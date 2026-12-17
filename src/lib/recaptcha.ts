// Server-side check for the Google reCAPTCHA v3 token the enquiry forms send.
// With no RECAPTCHA_SECRET_KEY set the check is skipped, so the site keeps
// working until real keys are added.

const VERIFY_URL = "https://www.google.com/recaptcha/api/siteverify";

function minScore(): number {
  const n = Number(process.env.RECAPTCHA_MIN_SCORE);
  return Number.isFinite(n) && n > 0 ? n : 0.5;
}

/** `action` must match what the form passed to getRecaptchaToken(). */
export async function verifyRecaptcha(
  token: unknown,
  ip?: string | null,
  action: string = "enquire",
): Promise<boolean> {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) return true;
  if (typeof token !== "string" || !token) {
    console.warn("[SWIFTROOMS RECAPTCHA] rejected: no token", { action });
    return false;
  }

  const form = new URLSearchParams({ secret, response: token });
  if (ip) form.set("remoteip", ip);

  let data: { success?: boolean; score?: number; action?: string; hostname?: string; "error-codes"?: string[] };
  try {
    const res = await fetch(VERIFY_URL, { method: "POST", body: form, signal: AbortSignal.timeout(8000) });
    data = await res.json();
  } catch (err) {
    // If Google can't be reached, let the lead through rather than lose it.
    console.error("[SWIFTROOMS RECAPTCHA] verify failed, allowing", err);
    return true;
  }

  const ok =
    data.success === true &&
    data.action === action &&
    typeof data.score === "number" &&
    data.score >= minScore();

  // Scores are logged either way so the threshold can be tuned later.
  console.log("[SWIFTROOMS RECAPTCHA]", JSON.stringify({
    ok,
    score: data.score,
    action: data.action,
    expected: action,
    hostname: data.hostname,
    errors: data["error-codes"],
  }));
  return ok;
}
