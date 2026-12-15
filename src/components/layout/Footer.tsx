import Link from "next/link";
import { getSiteSettings } from "@/lib/site-settings";
import { BRAND_NAV_LINKS } from "@/lib/brandNavLinks";
import FooterCtaStrip from "./FooterCtaStrip";
import WhatsAppLink from "./WhatsAppLink";

// Simple-icons-style paths (viewBox 0 0 24 24), one per platform name used in
// siteSettings.social — falls back to no icon (label-only) for an unknown platform.
const SOCIAL_ICON_PATHS: Record<string, string> = {
  Instagram:
    "M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zM12 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zm0 10.162a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z",
  Facebook:
    "M22.675 0h-21.35C.6 0 0 .6 0 1.325v21.351C0 23.4.6 24 1.325 24H12.82v-9.294H9.692v-3.622h3.128V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.464.099 2.796.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.622h-3.12V24h6.116C23.4 24 24 23.4 24 22.676V1.325C24 .6 23.4 0 22.675 0z",
  YouTube:
    "M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z",
  LinkedIn:
    "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 110-4.124 2.062 2.062 0 010 4.124zM7.119 20.452H3.554V9h3.565v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z",
  Pinterest:
    "M12.017 0C5.396 0 .029 5.367.029 11.987c0 5.079 3.158 9.417 7.618 11.162-.105-.949-.199-2.403.041-3.439.219-.937 1.406-5.957 1.406-5.957s-.359-.72-.359-1.781c0-1.663.967-2.911 2.171-2.911 1.023 0 1.518.769 1.518 1.688 0 1.029-.653 2.567-.992 3.995-.283 1.194.6 2.169 1.777 2.169 2.133 0 3.772-2.25 3.772-5.495 0-2.873-2.064-4.882-5.012-4.882-3.414 0-5.418 2.561-5.418 5.207 0 1.031.397 2.138.893 2.738a.36.36 0 01.083.345l-.333 1.36c-.053.222-.174.269-.402.161-1.499-.698-2.436-2.889-2.436-4.649 0-3.785 2.75-7.262 7.929-7.262 4.163 0 7.398 2.967 7.398 6.931 0 4.136-2.607 7.464-6.227 7.464-1.216 0-2.359-.632-2.75-1.378l-.748 2.853c-.271 1.043-1.002 2.35-1.492 3.146 1.124.347 2.317.535 3.554.535 6.624 0 11.99-5.367 11.99-11.987C24.007 5.367 18.641.001 12.017.001z",
  WhatsApp:
    "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z",
};

type FooterLinkGroup = { heading: string; links: { label: string; href: string }[] };

function companyLinksWithShopByBrand(group: FooterLinkGroup) {
  if (group.heading.trim().toLowerCase() !== "company") return group.links;
  if (group.links.some((l) => l.href === "/brands")) return group.links;
  const links = [...group.links];
  const portfolioIdx = links.findIndex((l) => l.href === "/portfolio");
  links.splice(portfolioIdx === -1 ? links.length : portfolioIdx + 1, 0, {
    label: "Shop By Brand",
    href: "/brands",
  });
  return links;
}

export default async function Footer() {
  const settings = await getSiteSettings();
  const { contact, showroom, factory, social, footerLinks, footer, cta } = settings;

  return (
    <footer className="bg-[#030213] text-white">
      {/* CTA strip — hidden on pages that already end in their own CTA
          section, so the same "get a quote" prompt doesn't show twice in a
          row; see FooterCtaStrip.tsx for the page list. */}
      <FooterCtaStrip
        heading={footer.ctaHeading}
        subtext={footer.ctaSubtext}
        quoteLabel={cta.quoteLabel}
        showroomLabel={cta.showroomLabel}
      />

      {/* Main footer */}
      <div className="max-w-screen-xl mx-auto px-5 md:px-8 py-16">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6 md:gap-10 mb-10 md:mb-14">
          {/* Brand */}
          <div className="col-span-2 md:col-span-3 lg:col-span-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/logo.svg"
              alt="Swiftrooms LOGO for Aluminium Doors and Windows Dubai"
              width={196}
              height={40}
              className="h-10 w-auto mb-6 opacity-90"
              style={{ filter: "brightness(0) invert(1)" }}
            />
            <p className="text-white/70 text-sm leading-relaxed max-w-xs mb-7">
              {footer.brandBlurb}
            </p>
            <div className="space-y-1.5 text-sm">
              <p className="text-label text-[#007969] mb-3">Contact</p>
              <a href={`tel:${contact.phoneRaw}`} className="block text-white/70 hover:text-white transition-colors">
                Sales: {contact.phone}
              </a>
              <a href={`tel:${contact.servicePhoneRaw}`} className="block text-white/70 hover:text-white transition-colors">
                Service: {contact.servicePhone}
              </a>
              <a href={`mailto:${contact.email}`} className="block text-white/70 hover:text-white transition-colors">
                {contact.email}
              </a>
              <p className="text-white/60 mt-3">
                Showroom:
                <br />
                {showroom.addressLine1}
                <br />
                {showroom.addressLine2}
              </p>
              <p className="text-white/60 mt-3">
                Factory:
                <br />
                {factory.addressLine1}
                <br />
                {factory.addressLine2}
              </p>
            </div>

            {social.length > 0 && (
              <div className="flex items-center gap-3 mt-6">
                {social.map((s) => {
                  const path = SOCIAL_ICON_PATHS[s.platform];
                  if (!path) return null;
                  const waNumber = s.platform === "WhatsApp" ? s.url.match(/wa\.me\/(\d+)/)?.[1] : undefined;
                  if (waNumber) {
                    return (
                      <WhatsAppLink
                        key={s.platform}
                        placement="footer-social"
                        number={waNumber}
                        aria-label={s.platform}
                        className="w-8 h-8 flex items-center justify-center rounded-full border border-white/30 text-white/70 hover:text-white hover:border-white/60 transition-colors"
                      >
                        <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4" aria-hidden="true">
                          <path d={path} />
                        </svg>
                      </WhatsAppLink>
                    );
                  }
                  return (
                    <a
                      key={s.platform}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={s.platform}
                      className="w-8 h-8 flex items-center justify-center rounded-full border border-white/30 text-white/70 hover:text-white hover:border-white/60 transition-colors"
                    >
                      <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4" aria-hidden="true">
                        <path d={path} />
                      </svg>
                    </a>
                  );
                })}
              </div>
            )}
          </div>

          {/* Link groups — footerLinks comes from Sanity when populated there,
              which fully replaces the code defaults group-for-group. "Shop By
              Brand" is spliced into the Company column here instead, so it
              always shows regardless of what's editable in the CMS. */}
          {footerLinks.map((group) => (
            <div key={group.heading}>
              <p className="text-label text-[#007969] mb-5">{group.heading}</p>
              <ul className="space-y-1">
                {companyLinksWithShopByBrand(group).map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="block py-3 text-white/70 text-sm hover:text-white transition-colors">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* Hours */}
          <div className="col-span-2 md:col-span-1">
            <p className="text-label text-[#007969] mb-5">Showroom Hours</p>
            <div className="space-y-2 text-sm text-white/70">
              {showroom.hours.map((h) => (
                <div key={h.days} className="grid grid-cols-[1fr_auto] gap-x-4 items-baseline">
                  <span className="whitespace-nowrap">{h.days}</span>
                  <span className="whitespace-nowrap text-right">{h.opens} – {h.closes}</span>
                </div>
              ))}
              <div className="grid grid-cols-[1fr_auto] gap-x-4 items-baseline">
                <span className="whitespace-nowrap">Friday</span>
                <span className="whitespace-nowrap text-right">Closed</span>
              </div>
            </div>
            <div className="mt-8">
              <p className="text-label text-[#007969] mb-3">Shop By Brand</p>
              <div className="grid grid-cols-2 gap-x-4 text-sm text-white/70">
                {BRAND_NAV_LINKS.map((b) => (
                  <Link key={b.href} href={b.href} className="block py-1 hover:text-white transition-colors">
                    {b.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="border-t border-white/10 pt-8 pb-[72px] lg:pb-0 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <p className="text-white/50 text-xs">
            © {new Date().getFullYear()} Swiftrooms. All rights reserved.
          </p>
          <p className="text-white/50 text-xs">
            {footer.bottomTagline}
          </p>
        </div>
      </div>
    </footer>
  );
}
