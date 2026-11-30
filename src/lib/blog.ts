// Blog data layer: Sanity-first with a data.ts fallback.
//
// - If Sanity is configured AND returns posts, those are used.
// - data.ts posts whose slug isn't in Sanity are merged in (additive migration).
// - If Sanity is not configured or the fetch fails, everything falls back to
//   data.ts so the site (and build) never breaks.
//
// Sanity posts are normalised into the existing `BlogPost` shape so all the
// rendering code works unchanged.
import { stegaClean } from "next-sanity";
import { blogPosts, type BlogPost } from "@/lib/data";

// Article = the normalised BlogPost. `portableText` carries the raw Portable
// Text body for Sanity-sourced posts (and rich data.ts posts), rendered richly.
export type Article = BlogPost;

const MONTHS: Record<string, number> = {
  January: 1, February: 2, March: 3, April: 4, May: 5, June: 6,
  July: 7, August: 8, September: 9, October: 10, November: 11, December: 12,
};

function sortByDate(posts: BlogPost[]): BlogPost[] {
  return [...posts].sort((a, b) => {
    const [aM, aY] = a.date.split(" ");
    const [bM, bY] = b.date.split(" ");
    return (parseInt(bY) * 100 + (MONTHS[bM] ?? 0)) - (parseInt(aY) * 100 + (MONTHS[aM] ?? 0));
  });
}

function formatDate(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}

// Portable Text → the existing { heading?, paragraphs[] } section shape.
type PTBlock = { _type?: string; style?: string; children?: { text?: string }[] };
function portableTextToSections(blocks?: unknown): BlogPost["body"] {
  if (!Array.isArray(blocks)) return [];
  const sections: BlogPost["body"] = [];
  let current: { heading?: string; paragraphs: string[] } = { paragraphs: [] };
  for (const b of blocks as PTBlock[]) {
    if (b?._type !== "block") continue;
    const text = (b.children ?? []).map((c) => c.text ?? "").join("").trim();
    if (!text) continue;
    if (b.style && /^h[1-6]$/.test(b.style)) {
      if (current.heading || current.paragraphs.length) sections.push(current);
      current = { heading: text, paragraphs: [] };
    } else {
      current.paragraphs.push(text);
    }
  }
  if (current.heading || current.paragraphs.length) sections.push(current);
  return sections;
}

const sanityConfigured = () => Boolean(process.env.NEXT_PUBLIC_SANITY_PROJECT_ID);

type RawSanityPost = {
  slug: string;
  title: string;
  category?: string;
  excerpt?: string;
  readTime?: string;
  publishedAt?: string;
  mainImage?: unknown;
  body?: unknown;
  relatedProducts?: { name: string; href: string }[];
};

async function normalize(p: RawSanityPost): Promise<Article> {
  let image = "";
  if (p.mainImage) {
    try {
      const { urlFor } = await import("@/sanity/lib/image");
      image = urlFor(p.mainImage).width(1200).fit("max").url();
    } catch {
      image = "";
    }
  }
  // Designed covers (wide ~2:1 banners with the title/logo baked in) must be
  // shown whole, not cropped to the hero box. A Sanity asset ref encodes the
  // original size (image-<id>-<w>x<h>-<ext>); only that wide ratio opts in, so
  // ordinary 3:2 / portrait photo covers keep the cropped hero.
  let imageSize: BlogPost["imageSize"];
  const cover = p.mainImage as { asset?: { _ref?: string }; alt?: string } | undefined;
  const dims = /-(\d+)x(\d+)-[a-z]+$/i.exec(cover?.asset?._ref ?? "");
  if (dims) {
    const w = Number(dims[1]);
    const h = Number(dims[2]);
    if (w / h >= 1.9 && w / h <= 2.1) imageSize = { width: w, height: h };
  }
  const imageAlt = cover?.alt ? stegaClean(cover.alt) : undefined;
  // In Draft Mode, Sanity strings arrive stega-encoded (invisible characters
  // that power click-to-edit overlays). Strip it from any value used for
  // routing, keys, sorting or matching so links and logic never break; keep it
  // on the *displayed* rich text (title, excerpt, Portable Text body) so those
  // fields remain clickable in Visual Editing.
  return {
    slug: stegaClean(p.slug),
    date: formatDate(stegaClean(p.publishedAt)),
    category: stegaClean(p.category) ?? "Insight",
    title: p.title,
    excerpt: p.excerpt ?? "",
    readTime: stegaClean(p.readTime) ?? "",
    image,
    imageAlt,
    imageSize,
    body: portableTextToSections(p.body),
    portableText: Array.isArray(p.body) ? p.body : undefined,
    relatedProducts: p.relatedProducts?.map((rp) => ({
      name: rp.name,
      href: stegaClean(rp.href),
    })),
  };
}

async function sanityList(): Promise<BlogPost[]> {
  if (!sanityConfigured()) return [];
  try {
    const { getPosts } = await import("@/sanity/lib/posts");
    const posts = (await getPosts()) as unknown as RawSanityPost[];
    return Promise.all(posts.map(normalize));
  } catch {
    return [];
  }
}

// Slugs only — deliberately does NOT go through the draft-aware `getPosts`, so it
// is safe to call from `generateStaticParams` and `sitemap`, where the dynamic
// `draftMode()` API is unavailable. Uses the plain published client.
async function sanitySlugList(): Promise<string[]> {
  if (!sanityConfigured()) return [];
  try {
    const { getPostSlugs } = await import("@/sanity/lib/posts");
    const rows = await getPostSlugs();
    return rows.map((r) => r.slug).filter(Boolean);
  } catch {
    return [];
  }
}

/** All articles — Sanity merged over data.ts (Sanity wins on slug), newest first. */
export async function getArticles(): Promise<BlogPost[]> {
  const sanity = await sanityList();
  const sanitySlugs = new Set(sanity.map((p) => p.slug));
  const merged = [...sanity, ...blogPosts.filter((p) => !sanitySlugs.has(p.slug))];
  return sortByDate(merged);
}

/** Union of Sanity + data.ts slugs, for generateStaticParams. */
export async function getArticleSlugs(): Promise<string[]> {
  const sanity = await sanitySlugList();
  return [...new Set([...sanity, ...blogPosts.map((p) => p.slug)])];
}

// Sanity's post schema has no SEO fields, so a meta title/description set on
// the matching data.ts post still applies when Sanity serves the post.
function withLocalSeo(post: BlogPost): BlogPost {
  const local = blogPosts.find((p) => p.slug === post.slug);
  if (!local?.metaTitle && !local?.metaDescription) return post;
  return { ...post, metaTitle: local.metaTitle, metaDescription: local.metaDescription };
}

/** Single article by slug — Sanity first, then data.ts. */
export async function getArticle(slug: string): Promise<Article | null> {
  if (sanityConfigured()) {
    try {
      const { getPost } = await import("@/sanity/lib/posts");
      const p = (await getPost(slug)) as unknown as RawSanityPost | null;
      if (p && p.slug) return withLocalSeo(await normalize(p));
    } catch {
      // fall through to data.ts
    }
  }
  return blogPosts.find((p) => p.slug === slug) ?? null;
}
