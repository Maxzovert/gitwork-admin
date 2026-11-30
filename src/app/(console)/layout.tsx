import { AdminShell } from "@/components/shell";
import { requireAdmin } from "@/lib/auth";

export default async function ConsoleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = await requireAdmin();

  return <AdminShell email={user.emailAdress}>{children}</AdminShell>;
}
