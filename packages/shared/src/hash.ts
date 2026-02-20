import { createHash } from "node:crypto";

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/**
 * Deterministic bucket in [0, 99] from (userId, flagKey, seed).
 * Uses SHA-256 and first 4 bytes as uint32.
 */
export function bucket99(userId: string, flagKey: string, seed: string): number {
  const input = `${userId}:${flagKey}:${seed}`;
  const digest = createHash("sha256").update(input).digest();
  const n =
    (digest[0]! << 24) |
    (digest[1]! << 16) |
    (digest[2]! << 8) |
    (digest[3]!);
  return (n >>> 0) % 100;
}
