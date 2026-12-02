import { isDatabaseConfigured, connectDB } from "@/server/db/mongodb";
import { ok } from "@/lib/utils/api";
import mongoose from "mongoose";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  let database: "connected" | "not_configured" | "unreachable" = "not_configured";
  if (isDatabaseConfigured()) {
    try { await connectDB(); await mongoose.connection.db?.admin().ping(); database = "connected"; }
    catch { database = "unreachable"; }
  }
  return ok({ status: "ok", database });
}
