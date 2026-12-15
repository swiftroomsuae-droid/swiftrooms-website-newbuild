// Direct GoHighLevel / LeadConnector API delivery (go.leadoptimizer.co.uk).
//
// The inbound webhook only stores fields someone maps by hand inside the GHL
// workflow. This writes every form answer straight onto the contact as a
// custom field instead, so the answers show under "All fields" on the lead
// with no workflow mapping at all.
//
// Server-only env (Vercel → Settings → Environment Variables):
//   GHL_PIT_TOKEN    — Private Integration token with contacts.readonly,
//                      contacts.write, locations/customFields.readonly and
//                      locations/customFields.write
//   GHL_LOCATION_ID  — the sub-account id (the id after /location/ in the URL)
//
// When either is unset this is a no-op, same convention as the webhook.

import type { CrmLead } from "./crm";
import { joinValue } from "./crm";

const API_BASE = "https://services.leadconnectorhq.com";
const API_VERSION = "2021-07-28";
const TIMEOUT_MS = 8_000;

type DataType = "TEXT" | "LARGE_TEXT";

// Lead key → custom field shown on the contact. Matched by name, so fields the
// team already created by hand with these names are reused, not duplicated.
const FIELDS: [key: string, name: string, dataType: DataType][] = [
  ["projectType", "Interested In", "TEXT"],
  ["propertyType", "Property Type", "TEXT"],
  ["productsNeeded", "Products Needed", "TEXT"],
  ["area", "Area", "TEXT"],
  ["emirate", "Emirate", "TEXT"],
  // GHL refuses custom fields named like standard ones ("Address", "GCLID").
  ["address", "Site Address", "TEXT"],
  ["location", "Project Location", "TEXT"],
  ["projectStage", "Project Stage", "TEXT"],
  ["budgetScope", "Budget / Scope", "TEXT"],
  ["timeline", "Timeline", "TEXT"],
  ["contactMethod", "Preferred Contact", "TEXT"],
  ["visitType", "Visit Purpose", "TEXT"],
  ["preferredTime", "Preferred Visit Date/Time", "TEXT"],
  ["altDateTime", "Alternative Visit Date/Time", "TEXT"],
  ["numVisitors", "Number of Visitors", "TEXT"],
  ["visitorRole", "Visitor Role", "TEXT"],
  ["resourceTitle", "Requested Resource", "TEXT"],
  ["files", "Files", "TEXT"],
  ["notes", "Project Notes", "LARGE_TEXT"],
  ["message", "Message", "LARGE_TEXT"],
  ["source", "Enquiry Form", "TEXT"],
  ["pageSource", "Enquiry Page / Widget", "TEXT"],
  ["submittedAt", "Enquiry Submitted At", "TEXT"],
  ["summary", "Enquiry Summary", "LARGE_TEXT"],
  // Source tracking (same structure as The Indus Club's CRM).
  ["leadId", "Website Lead ID", "TEXT"],
  ["sourceOfContact", "Source Of Contact", "TEXT"],
  ["nameOfSource", "Name Of Source", "TEXT"],
  ["campaignName", "Campaign Name", "TEXT"],
  ["leadReceivedVia", "Lead Received Via", "TEXT"],
  ["utm_source", "UTM Source", "TEXT"],
  ["utm_medium", "UTM Medium", "TEXT"],
  ["utm_campaign", "UTM Campaign", "TEXT"],
  ["utm_term", "UTM Term", "TEXT"],
  ["utm_content", "UTM Content", "TEXT"],
  ["utm_id", "UTM ID", "TEXT"],
  ["gclid", "Google Click ID", "TEXT"],
  ["gbraid", "GBRAID", "TEXT"],
  ["wbraid", "WBRAID", "TEXT"],
  ["fbclid", "FBCLID", "TEXT"],
  ["landing_page", "First Landing Page", "LARGE_TEXT"],
  ["last_landing_page", "Last Landing Page", "LARGE_TEXT"],
  ["referrer", "Referrer", "TEXT"],
  ["first_visit_time", "First Visit Time", "TEXT"],
];

// Source fields describe one lead as a set. A blank value is written too, so a
// returning contact's newer lead never keeps an older lead's campaign or UTMs.
const SOURCE_KEYS = new Set([
  "leadId", "sourceOfContact", "nameOfSource", "campaignName", "leadReceivedVia",
  "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "utm_id",
  "gclid", "gbraid", "wbraid", "fbclid",
  "landing_page", "last_landing_page", "referrer", "first_visit_time",
]);

const tagSlug = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function env() {
  return { token: process.env.GHL_PIT_TOKEN, locationId: process.env.GHL_LOCATION_ID };
}

async function ghl(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${env().token}`,
      Version: API_VERSION,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

const normaliseName = (n: string) => n.trim().toLowerCase();

// Field name → id, cached per server instance so warm invocations skip the
// lookup. Reset on failure so a transient error doesn't stick.
let fieldIds: Promise<Map<string, string>> | null = null;

async function loadFieldIds(locationId: string): Promise<Map<string, string>> {
  const res = await ghl(`/locations/${locationId}/customFields?model=contact`);
  if (!res.ok) throw new Error(`customFields list ${res.status}: ${await res.text().catch(() => "")}`);
  const data = (await res.json()) as { customFields?: { id: string; name: string }[] };

  const ids = new Map<string, string>();
  for (const f of data.customFields ?? []) ids.set(normaliseName(f.name), f.id);

  // Create any missing fields — only happens once per location. Small parallel
  // batches keep the first lead fast while staying under GHL's burst limit.
  const missing = FIELDS.filter(([, name]) => !ids.has(normaliseName(name)));
  for (let i = 0; i < missing.length; i += 5) {
    await Promise.all(
      missing.slice(i, i + 5).map(async ([, name, dataType]) => {
        const created = await ghl(`/locations/${locationId}/customFields`, {
          method: "POST",
          body: JSON.stringify({ name, dataType, model: "contact" }),
        });
        if (!created.ok) {
          console.error("[CRM API] could not create field", name, created.status, await created.text().catch(() => ""));
          return;
        }
        const body = (await created.json()) as { customField?: { id: string }; id?: string };
        const id = body.customField?.id ?? body.id;
        if (id) ids.set(normaliseName(name), id);
      }),
    );
  }
  return ids;
}

function getFieldIds(locationId: string) {
  fieldIds ??= loadFieldIds(locationId).catch((err) => {
    fieldIds = null;
    throw err;
  });
  return fieldIds;
}

/** True when the API credentials are configured. */
export function ghlApiConfigured(): boolean {
  const { token, locationId } = env();
  return Boolean(token && locationId);
}

/**
 * Upsert the contact with every answer as a custom field. Never throws —
 * returns whether GHL accepted it. Upsert dedupes on email/phone, so the
 * webhook workflow's own Create/Update Contact lands on the same record.
 */
export async function upsertContactWithFields(lead: CrmLead): Promise<boolean> {
  const { locationId } = env();
  if (!ghlApiConfigured() || !locationId) return false;

  const email = joinValue(lead.email).trim();
  const phone = joinValue(lead.phone).trim();
  if (!email && !phone) return false; // GHL needs one of them to upsert

  try {
    const ids = await getFieldIds(locationId);
    const customFields = FIELDS.flatMap(([key, name]) => {
      const id = ids.get(normaliseName(name));
      const value = joinValue(lead[key]).trim();
      if (!id) return [];
      if (value || SOURCE_KEYS.has(key)) return [{ id, field_value: value }];
      return [];
    });

    const res = await ghl("/contacts/upsert", {
      method: "POST",
      body: JSON.stringify({
        locationId,
        firstName: joinValue(lead.firstName) || undefined,
        lastName: joinValue(lead.lastName) || undefined,
        name: joinValue(lead.fullName) || undefined,
        email: email || undefined,
        phone: phone || undefined,
        source: joinValue(lead.source) || "Website",
        // No `tags` here: upsert REPLACES the contact's tags (wiping ones the
        // team or a workflow added earlier). They are added below instead.
        customFields,
      }),
    });
    if (!res.ok) {
      console.error("[CRM API] upsert rejected", res.status, await res.text().catch(() => ""));
      return false;
    }
    const contactId = ((await res.json().catch(() => ({}))) as { contact?: { id?: string } }).contact?.id;
    if (contactId) {
      const tags = [
        "website-lead",
        `form-${joinValue(lead.formType) || "enquiry"}`,
        ...[lead.sourceOfContact, lead.nameOfSource]
          .map((v) => tagSlug(joinValue(v)))
          .filter((v) => v && !v.startsWith("referral-"))
          .map((v) => `source-${v}`),
      ];
      const tagRes = await ghl(`/contacts/${contactId}/tags`, { method: "POST", body: JSON.stringify({ tags }) });
      if (!tagRes.ok) console.error("[CRM API] tags rejected", tagRes.status, await tagRes.text().catch(() => ""));
    }
    return true;
  } catch (err) {
    console.error("[CRM API] upsert failed", err);
    return false;
  }
}
