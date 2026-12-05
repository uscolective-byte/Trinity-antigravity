import { SecretBinding } from "./types";

/**
 * Checks whether a string secret or Cloudflare Secrets Store binding is attached.
 * Presence is configuration metadata only — never proof of provider verification.
 */
export function hasSecretBinding(...candidates: Array<SecretBinding | undefined>): boolean {
  for (const c of candidates) {
    if (typeof c === "string" && c.trim().length > 0) return true;
    if (c && typeof c === "object" && typeof c.get === "function") return true;
  }
  return false;
}

/**
 * Resolves the first non-empty secret value from Worker secret strings or
 * Cloudflare Account Secrets Store bindings (`await binding.get()`).
 * Never logs or returns secret values in error messages.
 */
export async function resolveSecret(...candidates: Array<SecretBinding | undefined>): Promise<string | null> {
  for (const c of candidates) {
    if (typeof c === "string" && c.trim().length > 0) {
      return c.trim();
    }
    if (c && typeof c === "object" && typeof c.get === "function") {
      try {
        const val = await c.get();
        if (typeof val === "string" && val.trim().length > 0) {
          return val.trim();
        }
      } catch {
        // Fail closed on missing scope or unavailable Secrets Store binding.
      }
    }
  }
  return null;
}
