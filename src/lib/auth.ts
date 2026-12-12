import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { db } from "@/lib/db";
import { getAdminEmails, getAdminPassword, getSessionSecret } from "@/lib/env";
import { rateLimit } from "@/lib/rate-limit";

export const ADMIN_COOKIE = "gitwork_admin_session";

export type AdminSession = {
  userId: string;
  email: string;
};

function secretKey() {
  return new TextEncoder().encode(getSessionSecret());
}

export async function createAdminSession(session: AdminSession) {
  const token = await new SignJWT({
    userId: session.userId,
    email: session.email,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(secretKey());

  const jar = await cookies();
  jar.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function destroyAdminSession() {
  const jar = await cookies();
  jar.delete(ADMIN_COOKIE);
}

export async function readAdminSession(): Promise<AdminSession | null> {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      algorithms: ["HS256"],
    });
    const userId = payload.userId;
    const email = payload.email;
    if (typeof userId !== "string" || typeof email !== "string") return null;
    return { userId, email };
  } catch {
    return null;
  }
}

function isRestricted(banStatus: string) {
  return banStatus === "BLOCKED" || banStatus === "TEMP_BANNED" || banStatus === "PERMANENT";
}

export async function requireAdmin() {
  const session = await readAdminSession();
  if (!session) redirect("/login");

  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      emailAdress: true,
      firstName: true,
      lastName: true,
      platformRole: true,
      banStatus: true,
      banExpiresAt: true,
    },
  });

  if (!user || user.platformRole !== "ADMIN") {
    await destroyAdminSession();
    redirect("/login");
  }

  if (
    user.banStatus === "TEMP_BANNED" &&
    user.banExpiresAt &&
    user.banExpiresAt.getTime() <= Date.now()
  ) {
    await db.user.update({
      where: { id: user.id },
      data: {
        banStatus: "NONE",
        banReason: null,
        bannedAt: null,
        banExpiresAt: null,
      },
    });
  } else if (isRestricted(user.banStatus)) {
    await destroyAdminSession();
    redirect("/login");
  }

  return { session, user };
}

export async function authenticateAdmin(emailRaw: string, password: string) {
  const email = emailRaw.trim().toLowerCase();
  const allowed = getAdminEmails();
  const genericError = "Invalid credentials.";

  const limited = await rateLimit({
    key: `admin-login:${email || "unknown"}`,
    limit: 5,
    windowMs: 15 * 60_000,
  });
  if (!limited.ok) {
    return {
      ok: false as const,
      error: "Too many login attempts. Try again later.",
    };
  }

  if (!allowed.includes(email) || password !== getAdminPassword()) {
    return { ok: false as const, error: genericError };
  }

  let user = await db.user.findFirst({
    where: { emailAdress: { equals: email, mode: "insensitive" } },
    select: {
      id: true,
      emailAdress: true,
      platformRole: true,
      banStatus: true,
      banExpiresAt: true,
    },
  });

  if (!user) {
    user = await db.user.create({
      data: {
        emailAdress: email,
        platformRole: "ADMIN",
        firstName: "Admin",
        accountType: "REAL",
      },
      select: {
        id: true,
        emailAdress: true,
        platformRole: true,
        banStatus: true,
        banExpiresAt: true,
      },
    });
  } else if (user.platformRole !== "ADMIN") {
    user = await db.user.update({
      where: { id: user.id },
      data: { platformRole: "ADMIN" },
      select: {
        id: true,
        emailAdress: true,
        platformRole: true,
        banStatus: true,
        banExpiresAt: true,
      },
    });
  }

  if (
    user.banStatus === "TEMP_BANNED" &&
    user.banExpiresAt &&
    user.banExpiresAt.getTime() <= Date.now()
  ) {
    user = await db.user.update({
      where: { id: user.id },
      data: {
        banStatus: "NONE",
        banReason: null,
        bannedAt: null,
        banExpiresAt: null,
      },
      select: {
        id: true,
        emailAdress: true,
        platformRole: true,
        banStatus: true,
        banExpiresAt: true,
      },
    });
  }

  if (isRestricted(user.banStatus)) {
    return { ok: false as const, error: "This account is restricted." };
  }

  await createAdminSession({ userId: user.id, email: user.emailAdress });
  return { ok: true as const };
}
