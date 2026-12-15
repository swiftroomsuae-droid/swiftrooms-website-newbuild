"use client";

// Every "WhatsApp us" link on the site goes through here so a chat that starts
// on the website can be matched to its source in Leads Ops (GHL):
//
//  1. The pre-filled message ends with a reference and the source, e.g.
//     "Ref: SR-M4X7K2-9QF · Google Ads". The team sees it in the WhatsApp
//     conversation and the same Ref is logged with the full UTM/click data.
//  2. /api/whatsapp-click logs the click with that Ref and the attribution.
//  3. A `whatsapp_click` dataLayer event goes to GTM for GA4 / Google Ads.

import { useCallback, useState, type AnchorHTMLAttributes, type MouseEvent, type ReactNode } from "react";
import { getAttribution, pushDataLayer } from "@/lib/attribution";
import { classifyLeadSource, makeLeadId, shortSourceLabel } from "@/lib/leadSource";

export const WA_NUMBER = "971505269149";
export const WA_DEFAULT_MESSAGE = "Hi Swiftrooms, I'd like to enquire about windows and doors for my project.";

export const waHref = (message: string, number = WA_NUMBER) =>
  `https://wa.me/${number}?text=${encodeURIComponent(message)}`;

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  /** Where on the site the link is, e.g. "floating-button". */
  placement: string;
  message?: string;
  number?: string;
  children: ReactNode;
};

export default function WhatsAppLink({
  placement,
  message = WA_DEFAULT_MESSAGE,
  number = WA_NUMBER,
  onClick,
  children,
  ...rest
}: Props) {
  // The server render has no attribution; the tagged href is built on hover,
  // focus or tap so it always reflects the visitor's stored source.
  const [href, setHref] = useState(() => waHref(message, number));

  const build = useCallback(() => {
    const attribution = getAttribution();
    const source = classifyLeadSource(attribution, window.location.hostname.replace(/^www\./, ""));
    const ref = makeLeadId();
    const text = `${message}\n\nRef: ${ref} · ${shortSourceLabel(source)}`;
    return { attribution, source, ref, url: waHref(text, number) };
  }, [message, number]);

  const prepare = () => setHref(build().url);

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    const { attribution, source, ref, url } = build();
    // Make sure the browser opens the tagged URL even if hover never ran (touch).
    e.currentTarget.href = url;
    setHref(url);

    pushDataLayer({
      event: "whatsapp_click",
      event_id: ref,
      placement,
      lead_source: source.sourceOfContact,
      lead_channel: source.nameOfSource,
      lead_campaign: source.campaign,
    });

    const body = JSON.stringify({ ref, placement, page: window.location.href, ...attribution });
    try {
      if (!navigator.sendBeacon?.("/api/whatsapp-click", new Blob([body], { type: "application/json" }))) {
        fetch("/api/whatsapp-click", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
      }
    } catch {}

    onClick?.(e);
  };

  return (
    <a
      {...rest}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onMouseEnter={(e) => {
        prepare();
        rest.onMouseEnter?.(e);
      }}
      onFocus={(e) => {
        prepare();
        rest.onFocus?.(e);
      }}
      onClick={handleClick}
    >
      {children}
    </a>
  );
}
