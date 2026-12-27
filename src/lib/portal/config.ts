import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export interface StudentDashboardConfig {
  dashboard_title: string;
  welcome_note: string;
  registration_guide_url: string | null;
  clearance_guide_url: string | null;
  handbook_url: string | null;
  exam_regulation_url: string | null;
  show_attendance: boolean;
  show_activities: boolean;
  show_report_card: boolean;
  show_entrepreneurship: boolean;
}

export const DEFAULT_STUDENT_DASHBOARD_CONFIG: StudentDashboardConfig = {
  dashboard_title: "Student Dashboard",
  welcome_note:
    "Welcome to your Raudhatul Iman Academy Student Portal. View your biodata, download your report sheets, and track your attendance.",
  registration_guide_url: null,
  clearance_guide_url: null,
  handbook_url: null,
  exam_regulation_url: null,
  show_attendance: true,
  show_activities: true,
  show_report_card: true,
  show_entrepreneurship: true,
};

export async function getStudentDashboardConfig(): Promise<StudentDashboardConfig> {
  if (!isSupabaseConfigured()) return DEFAULT_STUDENT_DASHBOARD_CONFIG;
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("student_dashboard_config")
      .select(
        "dashboard_title, welcome_note, registration_guide_url, clearance_guide_url, handbook_url, exam_regulation_url, show_attendance, show_activities, show_report_card, show_entrepreneurship"
      )
      .eq("id", 1)
      .maybeSingle();
    return (data as StudentDashboardConfig) ?? DEFAULT_STUDENT_DASHBOARD_CONFIG;
  } catch {
    return DEFAULT_STUDENT_DASHBOARD_CONFIG;
  }
}

export interface SchoolLeader {
  id: string;
  full_name: string;
  rank_title: string;
  department: string | null;
  photo_url: string | null;
  bio: string | null;
  sort_order: number;
  is_published: boolean;
}

export const DEFAULT_LEADERSHIP: SchoolLeader[] = [
  {
    id: "default-hm",
    full_name: "[PLACEHOLDER: Head Mistress Name]",
    rank_title: "Head Mistress",
    department: "School Administration",
    photo_url: null,
    bio: "Oversees academic standards, pupil welfare, and day-to-day school leadership.",
    sort_order: 1,
    is_published: true,
  },
  {
    id: "default-bursar",
    full_name: "[PLACEHOLDER: Bursar Name]",
    rank_title: "Bursar",
    department: "Finance & Accounts",
    photo_url: null,
    bio: "Manages school fees, invoices, receipts, and financial reporting.",
    sort_order: 2,
    is_published: true,
  },
  {
    id: "default-exam",
    full_name: "[PLACEHOLDER: Examination Officer Name]",
    rank_title: "Examination Officer",
    department: "Academic Assessment",
    photo_url: null,
    bio: "Coordinates examinations, continuous assessments, grading, and report cards.",
    sort_order: 3,
    is_published: true,
  },
  {
    id: "default-islamiyya",
    full_name: "[PLACEHOLDER: Director of Islamiyya Name]",
    rank_title: "Director of Islamiyya",
    department: "Islamiyya Section",
    photo_url: null,
    bio: "Leads Fiqh, Hadith, Seerah, Aqeedah, and Arabic language programmes.",
    sort_order: 4,
    is_published: true,
  },
  {
    id: "default-tahfiz",
    full_name: "[PLACEHOLDER: Director of Tahfiz Name]",
    rank_title: "Director of Tahfiz",
    department: "Tahfiz Section",
    photo_url: null,
    bio: "Guides Qur'an memorisation, revision schedules, and Tajweed excellence.",
    sort_order: 5,
    is_published: true,
  },
  {
    id: "default-admissions",
    full_name: "[PLACEHOLDER: Admissions Officer Name]",
    rank_title: "Admissions Officer",
    department: "Admissions & Records",
    photo_url: null,
    bio: "Handles student enquiries, registration, and placement across all sections.",
    sort_order: 6,
    is_published: true,
  },
  {
    id: "default-ent",
    full_name: "[PLACEHOLDER: Entrepreneurship Coordinator Name]",
    rank_title: "Entrepreneurship Coordinator",
    department: "Skills & Vocational Training",
    photo_url: null,
    bio: "Coordinates Shop Maker, Tailor, and practical entrepreneurship courses.",
    sort_order: 7,
    is_published: true,
  },
];

export async function getPublishedLeadership(): Promise<SchoolLeader[]> {
  if (!isSupabaseConfigured()) return DEFAULT_LEADERSHIP;
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("school_leadership")
      .select(
        "id, full_name, rank_title, department, photo_url, bio, sort_order, is_published"
      )
      .eq("is_published", true)
      .order("sort_order", { ascending: true });
    return data && data.length > 0 ? (data as SchoolLeader[]) : DEFAULT_LEADERSHIP;
  } catch {
    return DEFAULT_LEADERSHIP;
  }
}
