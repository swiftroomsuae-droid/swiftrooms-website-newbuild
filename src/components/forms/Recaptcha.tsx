"use client";

// Google reCAPTCHA v3: invisible, no tickbox. The forms call
// getRecaptchaToken() at submit time (tokens expire after two minutes) and
// the server checks the score. Everything is skipped until
// NEXT_PUBLIC_RECAPTCHA_SITE_KEY is set.
import { useEffect } from "react";

export const RECAPTCHA_SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY ?? "";
// One action per form, so scores can be told apart in logs and in the
// reCAPTCHA admin. The server checks the action it expects.
export type RecaptchaAction = "enquire" | "showroom" | "resource";

type Grecaptcha = {
  ready: (cb: () => void) => void;
  execute: (siteKey: string, opts: { action: string }) => Promise<string>;
};

declare global {
  interface Window {
    grecaptcha?: Grecaptcha;
  }
}

let scriptPromise: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (window.grecaptcha) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(RECAPTCHA_SITE_KEY)}`;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        scriptPromise = null;
        reject(new Error("reCAPTCHA failed to load"));
      };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

/** Load the script early (while the visitor fills the form) so submit is fast. */
export function usePreloadRecaptcha() {
  useEffect(() => {
    if (RECAPTCHA_SITE_KEY) loadScript().catch(() => {});
  }, []);
}

/** A fresh token, or "" when reCAPTCHA is off or Google can't be reached. */
export async function getRecaptchaToken(action: RecaptchaAction = "enquire"): Promise<string> {
  if (!RECAPTCHA_SITE_KEY) return "";
  try {
    await loadScript();
    const g = window.grecaptcha;
    if (!g) return "";
    await new Promise<void>((resolve) => g.ready(resolve));
    return await g.execute(RECAPTCHA_SITE_KEY, { action });
  } catch {
    return "";
  }
}

/**
 * Google allows hiding the floating badge only if this notice is shown
 * near the form instead.
 */
export function RecaptchaNotice({ className = "" }: { className?: string }) {
  if (!RECAPTCHA_SITE_KEY) return null;
  return (
    <p className={`text-[0.7rem] leading-snug text-gray-400 ${className}`}>
      This site is protected by reCAPTCHA and the Google{" "}
      <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="underline">Privacy Policy</a>{" "}
      and{" "}
      <a href="https://policies.google.com/terms" target="_blank" rel="noopener noreferrer" className="underline">Terms of Service</a>{" "}
      apply.
    </p>
  );
}
