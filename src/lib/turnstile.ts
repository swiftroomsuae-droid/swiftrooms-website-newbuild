// Server-side check for the Cloudflare Turnstile token the enquiry forms send.
// With no TURNSTILE_SECRET_KEY set the check is skipped, so the site keeps
// working until real keys are added.

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export function turnstileEnabled(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY);
}

export async function verifyTurnstile(token: unknown, ip?: string | null): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (typeof token !== "string" || !token) return false;

  const form = new URLSearchParams({ secret, response: token });
  if (ip) form.set("remoteip", ip);

  try {
    const res = await fetch(VERIFY_URL, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(8000),
    });
    const data = (await res.json()) as { success?: boolean; "error-codes"?: string[] };
    if (!data.success) console.warn("[SWIFTROOMS TURNSTILE] rejected", data["error-codes"]);
    return data.success === true;
  } catch (err) {
    // If Cloudflare can't be reached, let the lead through rather than lose it.
    console.error("[SWIFTROOMS TURNSTILE] verify failed, allowing", err);
    return true;
  }
}
