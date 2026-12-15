import { NextRequest, NextResponse } from "next/server";
import { ATTRIBUTION_KEYS } from "@/lib/leadSource";
import { classifyLeadSource } from "@/lib/leadSource";

// Logs every website WhatsApp click with its Ref and source. A visitor who
// taps WhatsApp gives no phone number to the website, so there is no contact
// to write to in Leads Ops yet; the Ref in their first message links the chat
// back to this line (search the server log for the Ref).

const clean = (v: unknown) =>
  typeof v === "string" ? v.replace(/[\r\n]+/g, " ").trim().slice(0, 500) : "";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const ref = clean(body.ref);
    if (!/^SR-[A-Z0-9]+-[A-Z0-9]+$/.test(ref)) return new NextResponse(null, { status: 400 });

    const attribution: Record<string, string> = {};
    for (const k of ATTRIBUTION_KEYS) {
      const v = clean(body[k]);
      if (v) attribution[k] = v;
    }
    const source = classifyLeadSource(attribution);

    console.log(
      "[SWIFTROOMS WHATSAPP CLICK]",
      JSON.stringify({
        timestamp: new Date().toISOString(),
        ref,
        placement: clean(body.placement),
        page: clean(body.page),
        sourceOfContact: source.sourceOfContact,
        nameOfSource: source.nameOfSource,
        campaign: source.campaign,
        ...attribution,
      }),
    );
    return new NextResponse(null, { status: 204 });
  } catch {
    return new NextResponse(null, { status: 400 });
  }
}
