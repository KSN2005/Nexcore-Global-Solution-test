import "server-only";
import type { Actor } from "@/server/pricing/admin-service";

/**
 * Resolves the signed-in administrator for a request. Sign-in and roles arrive in the
 * admin phase; until then no request is an administrator, so admin routes answer 401.
 * There is deliberately no development bypass.
 */
export async function getAdminActor(_req: Request): Promise<Actor | null> {
  void _req;
  return null;
}
