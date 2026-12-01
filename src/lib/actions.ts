"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  authenticateAdmin,
  destroyAdminSession,
  requireAdmin,
} from "@/lib/auth";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { userPath } from "@/lib/user-path";

export async function loginAction(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const result = await authenticateAdmin(email, password);
  if (!result.ok) {
    return redirect(`/login?error=${encodeURIComponent(result.error)}`);
  }
  redirect("/");
}

export async function logoutAction() {
  await destroyAdminSession();
  redirect("/login");
}

const grantSchema = z.object({
  userId: z.string().min(1),
  amount: z.coerce.number().int().positive().max(1_000_000),
  note: z.string().max(200).optional(),
});

export async function grantCreditsAction(formData: FormData) {
  const admin = await requireAdmin();
  const parsed = grantSchema.safeParse({
    userId: formData.get("userId"),
    amount: formData.get("amount"),
    note: formData.get("note") || undefined,
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid grant");
  }

  const { userId, amount, note } = parsed.data;
  const referenceId = `admin-grant:${admin.user.id}:${Date.now()}`;

  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { credits: { increment: amount } },
    });
    const user = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: { credits: true },
    });
    await tx.creditTransaction.create({
      data: {
        userId,
        amount,
        balanceAfter: user.credits,
        reason: "GRANT",
        referenceId: note ? `${referenceId}:${note}` : referenceId,
      },
    });
  });

  revalidatePath(userPath(userId));
  revalidatePath(userPath(userId, "/transactions"));
  revalidatePath("/");
}

const setCreditsSchema = z.object({
  userId: z.string().min(1),
  credits: z.coerce.number().int().min(0).max(10_000_000),
});

export async function setCreditsAction(formData: FormData) {
  const admin = await requireAdmin();
  const parsed = setCreditsSchema.safeParse({
    userId: formData.get("userId"),
    credits: formData.get("credits"),
  });
  if (!parsed.success) throw new Error("Invalid credit balance");

  const { userId, credits } = parsed.data;
  await db.$transaction(async (tx) => {
    const before = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: { credits: true },
    });
    const delta = credits - before.credits;
    await tx.user.update({
      where: { id: userId },
      data: { credits },
    });
    if (delta !== 0) {
      await tx.creditTransaction.create({
        data: {
          userId,
          amount: delta,
          balanceAfter: credits,
          reason: delta > 0 ? "GRANT" : "REFUND",
          referenceId: `admin-set:${admin.user.id}:${Date.now()}`,
        },
      });
    }
  });

  revalidatePath(userPath(userId));
  revalidatePath(userPath(userId, "/transactions"));
}

const planSchema = z.object({
  userId: z.string().min(1),
  plan: z.enum(["FREE", "BASIC", "PRO"]),
});

export async function setPlanAction(formData: FormData) {
  const admin = await requireAdmin();
  const parsed = planSchema.safeParse({
    userId: formData.get("userId"),
    plan: formData.get("plan"),
  });
  if (!parsed.success) throw new Error("Invalid plan update");

  const { userId, plan } = parsed.data;
  const periodEnd =
    plan === "FREE" ? null : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const before = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { plan: true },
  });

  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: {
        plan,
        creditPeriodEndsAt: periodEnd,
      },
    });
    if (before.plan !== plan) {
      await tx.planChange.create({
        data: {
          userId,
          fromPlan: before.plan,
          toPlan: plan,
          reason: "admin-set-plan",
          periodEndsAt: periodEnd,
          changedByUserId: admin.user.id,
        },
      });
    }
  });

  revalidatePath(userPath(userId));
  revalidatePath("/");
}

const createUserSchema = z
  .object({
    email: z.string().email(),
    firstName: z.string().max(80).optional(),
    lastName: z.string().max(80).optional(),
    accountType: z.enum(["REAL", "DEMO"]),
    plan: z.enum(["FREE", "BASIC", "PRO"]).default("FREE"),
    credits: z.coerce.number().int().min(0).max(10_000_000).default(10_000),
    password: z.string().min(8).max(128).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.accountType === "DEMO" && !data.password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Password is required for demo accounts",
        path: ["password"],
      });
    }
  });

export async function createUserAction(formData: FormData) {
  const admin = await requireAdmin();
  const parsed = createUserSchema.safeParse({
    email: formData.get("email"),
    firstName: formData.get("firstName") || undefined,
    lastName: formData.get("lastName") || undefined,
    accountType: formData.get("accountType"),
    plan: formData.get("plan") || "FREE",
    credits: formData.get("credits") || 10_000,
    password: formData.get("password") || undefined,
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid user");
  }

  const data = parsed.data;
  const email = data.email.trim().toLowerCase();
  const existing = await db.user.findFirst({
    where: { emailAdress: { equals: email, mode: "insensitive" } },
    select: { id: true },
  });
  if (existing) throw new Error("A user with that email already exists.");

  const periodEnd =
    data.plan === "FREE"
      ? null
      : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const passwordHash =
    data.accountType === "DEMO" && data.password
      ? await hashPassword(data.password)
      : data.password
        ? await hashPassword(data.password)
        : null;

  const user = await db.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        emailAdress: email,
        firstName: data.firstName?.trim() || null,
        lastName: data.lastName?.trim() || null,
        accountType: data.accountType,
        plan: data.plan,
        credits: data.credits,
        creditPeriodEndsAt: periodEnd,
        passwordHash,
      },
    });

    await tx.planChange.create({
      data: {
        userId: created.id,
        fromPlan: null,
        toPlan: data.plan,
        reason: "admin-create",
        periodEndsAt: periodEnd,
        changedByUserId: admin.user.id,
      },
    });

    if (data.credits > 0) {
      await tx.creditTransaction.create({
        data: {
          userId: created.id,
          amount: data.credits,
          balanceAfter: data.credits,
          reason: "GRANT",
          referenceId: `admin-create:${created.id}`,
        },
      });
    }

    return created;
  });

  revalidatePath("/users");
  revalidatePath("/");
  redirect(userPath(user.id));
}

const banSchema = z.object({
  userId: z.string().min(1),
  banStatus: z.enum(["BLOCKED", "TEMP_BANNED", "PERMANENT"]),
  banReason: z.string().max(500).optional(),
  banExpiresAt: z.string().optional(),
});

export async function setBanAction(formData: FormData) {
  const admin = await requireAdmin();
  const parsed = banSchema.safeParse({
    userId: formData.get("userId"),
    banStatus: formData.get("banStatus"),
    banReason: formData.get("banReason") || undefined,
    banExpiresAt: formData.get("banExpiresAt") || undefined,
  });
  if (!parsed.success) throw new Error("Invalid ban request");

  const { userId, banStatus, banReason } = parsed.data;
  if (userId === admin.user.id) {
    throw new Error("Cannot ban your own admin account.");
  }

  const target = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { platformRole: true },
  });
  if (target.platformRole === "ADMIN") {
    throw new Error("Cannot ban a platform admin.");
  }

  let banExpiresAt: Date | null = null;
  if (banStatus === "TEMP_BANNED") {
    if (!parsed.data.banExpiresAt) {
      throw new Error("Temporary ban requires an expiry date.");
    }
    banExpiresAt = new Date(parsed.data.banExpiresAt);
    if (Number.isNaN(banExpiresAt.getTime()) || banExpiresAt.getTime() <= Date.now()) {
      throw new Error("Temporary ban expiry must be in the future.");
    }
  }

  await db.user.update({
    where: { id: userId },
    data: {
      banStatus,
      banReason: banReason?.trim() || null,
      bannedAt: new Date(),
      banExpiresAt,
    },
  });

  revalidatePath(`/users/${userId}`);
  revalidatePath("/users");
}

export async function clearBanAction(formData: FormData) {
  await requireAdmin();
  const userId = String(formData.get("userId") ?? "");
  if (!userId) throw new Error("Missing userId");

  await db.user.update({
    where: { id: userId },
    data: {
      banStatus: "NONE",
      banReason: null,
      bannedAt: null,
      banExpiresAt: null,
    },
  });

  revalidatePath(`/users/${userId}`);
  revalidatePath("/users");
}

const resetPasswordSchema = z.object({
  userId: z.string().min(1),
  password: z.string().min(8).max(128),
});

export async function resetDemoPasswordAction(formData: FormData) {
  await requireAdmin();
  const parsed = resetPasswordSchema.safeParse({
    userId: formData.get("userId"),
    password: formData.get("password"),
  });
  if (!parsed.success) throw new Error("Password must be at least 8 characters");

  const user = await db.user.findUniqueOrThrow({
    where: { id: parsed.data.userId },
    select: { accountType: true },
  });
  if (user.accountType !== "DEMO") {
    throw new Error("Password reset is only available for demo accounts.");
  }

  await db.user.update({
    where: { id: parsed.data.userId },
    data: { passwordHash: await hashPassword(parsed.data.password) },
  });

  revalidatePath(`/users/${parsed.data.userId}`);
}

function isNextRedirect(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string" &&
    String((error as { digest: string }).digest).startsWith("NEXT_REDIRECT")
  );
}

export async function deleteUserAction(formData: FormData) {
  const admin = await requireAdmin();
  const userId = String(formData.get("userId") ?? "");
  const confirmEmail = String(formData.get("confirmEmail") ?? "")
    .trim()
    .toLowerCase();

  const fail = (message: string): never => {
    // Always return to the list after a failed/ambiguous delete so we never
    // land on a deleted user's detail page (404).
    redirect(`/users?error=${encodeURIComponent(message)}`);
  };

  if (!userId) fail("Missing userId");

  if (userId === admin.user.id) {
    fail("Cannot delete your own admin account.");
  }

  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      emailAdress: true,
      platformRole: true,
      userToProjects: {
        where: { role: "OWNER" },
        select: { projectId: true },
      },
    },
  });

  if (!user) fail("User not found (may already be deleted).");

  if (user.platformRole === "ADMIN") {
    fail("Cannot delete a platform admin.");
  }

  if (confirmEmail !== user.emailAdress.toLowerCase()) {
    fail("Type the user email exactly to confirm deletion.");
  }

  const ownedProjectIds = user.userToProjects.map((m) => m.projectId);

  try {
    await db.$transaction(
      async (tx) => {
        // Hard-delete every project this user owns (and all nested project data).
        if (ownedProjectIds.length > 0) {
          const meetings = await tx.meeting.findMany({
            where: { projectId: { in: ownedProjectIds } },
            select: { id: true },
          });
          const meetingIds = meetings.map((m) => m.id);
          if (meetingIds.length > 0) {
            await tx.issue.deleteMany({
              where: { meetingId: { in: meetingIds } },
            });
          }
          await tx.meeting.deleteMany({
            where: { projectId: { in: ownedProjectIds } },
          });
          await tx.question.deleteMany({
            where: { projectId: { in: ownedProjectIds } },
          });
          await tx.questionThread.deleteMany({
            where: { projectId: { in: ownedProjectIds } },
          });
          await tx.commit.deleteMany({
            where: { projectId: { in: ownedProjectIds } },
          });
          await tx.sourceCodeEmbeddings.deleteMany({
            where: { projectId: { in: ownedProjectIds } },
          });
          await tx.indexingJob.deleteMany({
            where: { projectId: { in: ownedProjectIds } },
          });
          await tx.branchIndexState.deleteMany({
            where: { projectId: { in: ownedProjectIds } },
          });
          await tx.projectInvite.deleteMany({
            where: { projectId: { in: ownedProjectIds } },
          });
          await tx.userToProject.deleteMany({
            where: { projectId: { in: ownedProjectIds } },
          });
          // Other users' ledger rows may reference these projects.
          await tx.creditTransaction.updateMany({
            where: { projectId: { in: ownedProjectIds } },
            data: { projectId: null },
          });
          await tx.project.deleteMany({
            where: { id: { in: ownedProjectIds } },
          });
        }

        // Detach / remove remaining user-owned rows on shared projects.
        await tx.projectInvite.deleteMany({
          where: { createdByUserId: userId },
        });
        await tx.userToProject.deleteMany({ where: { userId } });
        await tx.indexingJob.updateMany({
          where: { triggeredByUserId: userId },
          data: { triggeredByUserId: null },
        });
        await tx.meeting.updateMany({
          where: { createdByUserId: userId },
          data: { createdByUserId: null },
        });
        await tx.planChange.updateMany({
          where: { changedByUserId: userId },
          data: { changedByUserId: null },
        });
        await tx.question.deleteMany({ where: { userId } });
        await tx.questionThread.deleteMany({ where: { userId } });
        await tx.creditTransaction.deleteMany({ where: { userId } });
        await tx.planChange.deleteMany({ where: { userId } });
        await tx.userApiToken.deleteMany({ where: { userId } });
        await tx.userSettings.deleteMany({ where: { userId } });
        await tx.user.delete({ where: { id: userId } });
      },
      {
        // Large repos (embeddings) need headroom; pooler timeouts caused P2028.
        maxWait: 20_000,
        timeout: 120_000,
      },
    );
  } catch (error) {
    if (isNextRedirect(error)) throw error;

    // P2028 / pooler glitches can throw after the row is already gone.
    const stillThere = await db.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!stillThere) {
      revalidatePath("/users");
      revalidatePath("/");
      redirect("/users?deleted=1");
    }

    console.error("[admin] deleteUser failed", userId, error);
    const message =
      error instanceof Error
        ? error.message.slice(0, 280)
        : "Delete failed. Try again.";
    fail(message);
  }

  revalidatePath("/users");
  revalidatePath("/");
  redirect("/users?deleted=1");
}

export async function restoreProjectAction(formData: FormData) {
  await requireAdmin();
  const projectId = String(formData.get("projectId") ?? "");
  if (!projectId) throw new Error("Missing projectId");

  await db.project.update({
    where: { id: projectId },
    data: { deletedAt: null },
  });

  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/projects");
}

export async function softDeleteProjectAction(formData: FormData) {
  await requireAdmin();
  const projectId = String(formData.get("projectId") ?? "");
  if (!projectId) throw new Error("Missing projectId");

  await db.project.update({
    where: { id: projectId },
    data: { deletedAt: new Date() },
  });

  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/projects");
}
