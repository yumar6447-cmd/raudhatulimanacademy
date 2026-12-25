import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export interface CmsBanner {
  id: string;
  title: string;
  subtitle: string | null;
  cta_label: string | null;
  cta_href: string | null;
}

export interface CmsNewsItem {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  body: string;
  cover_url: string | null;
  published_at: string | null;
}

export interface CmsEvent {
  id: string;
  title: string;
  description: string | null;
  event_date: string;
  location: string | null;
}

export interface CmsMediaItem {
  id: string;
  title: string;
  media_type: "photo" | "video";
  url: string;
  contains_pupil: boolean;
  has_parent_consent: boolean;
}

export interface CmsFaq {
  id: string;
  question: string;
  answer: string;
}

export async function getPublishedBanners(): Promise<CmsBanner[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("cms_banners")
      .select("id, title, subtitle, cta_label, cta_href")
      .eq("is_published", true)
      .order("sort_order", { ascending: true });
    return data ?? [];
  } catch {
    return [];
  }
}

export async function getPublishedPage(slug: string) {
  if (!isSupabaseConfigured()) return null;
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("cms_pages")
      .select("id, slug, title, body, updated_at")
      .eq("slug", slug)
      .eq("is_published", true)
      .single();
    return data;
  } catch {
    return null;
  }
}

export async function getPublishedNews(limit = 20): Promise<CmsNewsItem[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("cms_news")
      .select("id, slug, title, summary, body, cover_url, published_at")
      .eq("is_published", true)
      .order("published_at", { ascending: false })
      .limit(limit);
    return data ?? [];
  } catch {
    return [];
  }
}

export async function getPublishedNewsBySlug(
  slug: string
): Promise<CmsNewsItem | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("cms_news")
      .select("id, slug, title, summary, body, cover_url, published_at")
      .eq("slug", slug)
      .eq("is_published", true)
      .single();
    return data;
  } catch {
    return null;
  }
}

export async function getPublishedEvents(limit = 20): Promise<CmsEvent[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("cms_events")
      .select("id, title, description, event_date, location")
      .eq("is_published", true)
      .order("event_date", { ascending: true })
      .limit(limit);
    return data ?? [];
  } catch {
    return [];
  }
}

export async function getPublishedMedia(): Promise<CmsMediaItem[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("cms_media")
      .select("id, title, media_type, url, contains_pupil, has_parent_consent")
      .eq("is_published", true)
      .or("contains_pupil.eq.false,has_parent_consent.eq.true")
      .order("created_at", { ascending: false });
    return (data as CmsMediaItem[]) ?? [];
  } catch {
    return [];
  }
}

export async function getPublishedFaqs(): Promise<CmsFaq[]> {
  if (!isSupabaseConfigured()) {
    return [
      {
        id: "default-1",
        question: "Can a student join more than one section?",
        answer:
          "Yes. A student can join Western Education, Islamiyya, Tahfiz, or any combination under one profile and one combined fee account.",
      },
      {
        id: "default-2",
        question: "Which entrepreneurship courses are available?",
        answer:
          "Starting courses are Shop Maker (₦5,000) and Tailor (₦5,000), with additional courses managed by the school Admin.",
      },
    ];
  }
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("cms_faqs")
      .select("id, question, answer")
      .eq("is_published", true)
      .order("sort_order", { ascending: true });
    return data ?? [];
  } catch {
    return [];
  }
}

export async function getActiveEntrepreneurshipCourses() {
  const fallback = [
    {
      id: "shop-maker",
      title: "Shop Maker",
      description: "Practical retail and shop-keeping entrepreneurship training.",
      fee_kobo: 500000,
    },
    {
      id: "tailor",
      title: "Tailor",
      description: "Practical tailoring and garment-making entrepreneurship training.",
      fee_kobo: 500000,
    },
  ];
  if (!isSupabaseConfigured()) return fallback;
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("entrepreneurship_courses")
      .select("id, title, description, fee_kobo, schedule")
      .eq("is_active", true)
      .order("created_at", { ascending: true });
    return data?.length ? data : fallback;
  } catch {
    return fallback;
  }
}
