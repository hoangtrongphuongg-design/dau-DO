import { createHash } from "node:crypto";
import { sql } from "@/lib/db";

export function hashKey(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function getClientIp(headers: Headers) {
  const forwarded = headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown";
}

export async function isRateLimited(purpose: string, rawKey: string, maxFailures = 5, windowMinutes = 15) {
  const key = hashKey(rawKey);
  const rows = await sql`
    SELECT count(*)::int AS count
    FROM security_failures
    WHERE purpose = ${purpose}
      AND key_hash = ${key}
      AND failed_at > now() - (${windowMinutes} * interval '1 minute')
  `;
  return Number(rows[0]?.count || 0) >= maxFailures;
}

export async function registerFailure(purpose: string, rawKey: string) {
  const key = hashKey(rawKey);
  await sql`INSERT INTO security_failures (purpose, key_hash) VALUES (${purpose}, ${key})`;
}

export async function clearFailures(purpose: string, rawKey: string) {
  const key = hashKey(rawKey);
  await sql`DELETE FROM security_failures WHERE purpose = ${purpose} AND key_hash = ${key}`;
}
