import "server-only";
import type { Session } from "next-auth";

// Admin allowlist from ADMIN_EMAILS (comma-separated). Unset means no admins.
// Once we have a real users table with a role column, swap this for a
// DB-backed check.
const ADMIN_EMAILS: ReadonlySet<string> = new Set(
  (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean),
);

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.has(email.trim().toLowerCase());
}

export function isAdmin(session: Session | null): boolean {
  return isAdminEmail(session?.user?.email);
}
