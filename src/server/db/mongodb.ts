import "server-only";
import mongoose from "mongoose";
import { env } from "@/config/env";

/** One shared connection per server process (survives hot reloads in development). */
type Cache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };
const g = globalThis as unknown as { _nexcoreMongo?: Cache };
const cache: Cache = (g._nexcoreMongo ??= { conn: null, promise: null });

export class DatabaseNotConfigured extends Error {
  constructor() { super("MONGODB_URI is not set"); }
}

export function isDatabaseConfigured() { return !!env.MONGODB_URI; }

export async function connectDB() {
  if (!env.MONGODB_URI) throw new DatabaseNotConfigured();
  if (cache.conn && mongoose.connection.readyState === 1) return cache.conn;
  if (mongoose.connection.readyState !== 1 && mongoose.connection.readyState !== 2) {
    cache.conn = null;
    cache.promise = null;
  }
  cache.promise ??= mongoose.connect(env.MONGODB_URI, {
    dbName: env.MONGODB_DB,
    bufferCommands: false,
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
    socketTimeoutMS: 10_000,
    maxPoolSize: 10,
  });
  try {
    cache.conn = await cache.promise;
  } catch (e) {
    cache.conn = null;
    cache.promise = null;
    throw e;
  }
  return cache.conn;
}
