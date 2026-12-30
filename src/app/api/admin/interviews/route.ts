import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUserContext } from "@/lib/auth/roles";
import { sendParentEmail } from "@/lib/notifications/mailer";
import {
  hasTimeSlotConflict,
  isUnder18,
  renderInterviewTemplate,
} from "@/lib/interviews/service";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      interviews: [],
      templates: [],
      settings: {
        require_student_interview: true,
        require_staff_interview: true,
      },
    });
  }

  const user = await getCurrentUserContext();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isAdmin = user.roles.includes("admin");
  const isStaffPanel =
    user.roles.includes("teacher") ||
    user.roles.includes("staff") ||
    user.roles.includes("bursar") ||
    user.roles.includes("facilitator");

  // Applicants, students, and parents NEVER have access to interview outcome/notes API
  if (!isAdmin && !isStaffPanel) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const supabase = await createClient();
  const [{ data: interviews }, { data: settings }, { data: templates }] =
    await Promise.all([
      supabase
        .from("applicant_interviews")
        .select("*")
        .order("scheduled_at", { ascending: true }),
      isAdmin
        ? supabase
            .from("school_settings")
            .select("require_student_interview, require_staff_interview")
            .eq("id", 1)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      isAdmin
        ? supabase
            .from("interview_email_templates")
            .select("*")
            .order("template_key")
        : Promise.resolve({ data: null }),
    ]);

  // Filter for non-admin panel members so they only see interviews they are assigned to
  const filtered = isAdmin
    ? interviews ?? []
    : (interviews ?? []).filter(
        (iv) =>
          Array.isArray(iv.panel_staff_ids) &&
          iv.panel_staff_ids.includes(user.id)
      );

  return NextResponse.json({
    interviews: filtered,
    templates: templates ?? [],
    settings: settings ?? {
      require_student_interview: true,
      require_staff_interview: true,
    },
  });
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const user = await getCurrentUserContext();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isAdmin = user.roles.includes("admin");
  const body = await request.json().catch(() => null);
  const action = body?.action;
  const supabase = await createClient();
  const admin = createAdminClient();

  if (action === "schedule" || action === "reschedule") {
    if (!isAdmin || user.aal !== "aal2") {
      return NextResponse.json({ error: "Admin 2FA required." }, { status: 403 });
    }

    const parsed = z
      .object({
        interview_id: z.string().uuid().optional(),
        application_type: z.enum(["student", "staff"]),
        application_id: z.string().uuid(),
        scheduled_at: z.string().min(10),
        duration_minutes: z.coerce.number().int().min(10).max(240).default(30),
        venue_or_link: z.string().min(2).max(300),
        what_to_bring: z.string().max(400).optional(),
        contact_info: z.string().max(200).optional(),
        panel_staff_ids: z.array(z.string().uuid()).default([]),
        locale: z.enum(["en", "ha", "ar"]).default("en"),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid interview fields." },
        { status: 400 }
      );
    }

    const slotDate = new Date(parsed.data.scheduled_at);
    if (Number.isNaN(slotDate.getTime())) {
      return NextResponse.json({ error: "Invalid date/time." }, { status: 400 });
    }

    // Prevent two interviews in the same time slot
    const { data: existingSlots } = await admin
      .from("applicant_interviews")
      .select("id, scheduled_at, duration_minutes, status")
      .in("status", ["scheduled", "reschedule_requested"]);

    if (
      hasTimeSlotConflict(
        slotDate,
        parsed.data.duration_minutes,
        existingSlots ?? [],
        parsed.data.interview_id
      )
    ) {
      return NextResponse.json(
        {
          error:
            "Time slot conflict: another interview is already scheduled in this time slot.",
        },
        { status: 409 }
      );
    }

    let applicantName = "";
    let applicantEmail = "";
    let parentEmail: string | null = null;
    let notifyParent = false;

    if (parsed.data.application_type === "student") {
      const { data: app } = await admin
        .from("admission_applications")
        .select("id, applicant_data, parent_data, existing_parent_email")
        .eq("id", parsed.data.application_id)
        .single();
      if (!app) {
        return NextResponse.json(
          { error: "Student application not found." },
          { status: 404 }
        );
      }
      const st = app.applicant_data as Record<string, string>;
      const pr = app.parent_data as Record<string, string>;
      applicantName = st.full_name ?? "Applicant";
      parentEmail =
        (app as { existing_parent_email?: string | null }).existing_parent_email ||
        pr.email ||
        null;
      applicantEmail = parentEmail || "";
      notifyParent = isUnder18(st.dob) && Boolean(parentEmail);
    } else {
      const { data: vApp } = await admin
        .from("vacancy_applications")
        .select("id, applicant_name, email")
        .eq("id", parsed.data.application_id)
        .single();
      if (!vApp) {
        return NextResponse.json(
          { error: "Staff application not found." },
          { status: 404 }
        );
      }
      applicantName = vApp.applicant_name;
      applicantEmail = vApp.email;
    }

    const token = crypto.randomBytes(16).toString("hex");
    let savedId = parsed.data.interview_id ?? null;

    if (action === "reschedule" && parsed.data.interview_id) {
      const { error } = await admin
        .from("applicant_interviews")
        .update({
          scheduled_at: slotDate.toISOString(),
          duration_minutes: parsed.data.duration_minutes,
          venue_or_link: parsed.data.venue_or_link,
          what_to_bring: parsed.data.what_to_bring || null,
          contact_info: parsed.data.contact_info || null,
          panel_staff_ids: parsed.data.panel_staff_ids,
          status: "scheduled",
          applicant_response: "pending",
          reminder_24h_sent_at: null,
          reminder_day_sent_at: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", parsed.data.interview_id);
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    } else {
      const { data: inserted, error } = await admin
        .from("applicant_interviews")
        .insert({
          application_type: parsed.data.application_type,
          application_id: parsed.data.application_id,
          applicant_name: applicantName,
          applicant_email: applicantEmail,
          parent_email: parentEmail,
          scheduled_at: slotDate.toISOString(),
          duration_minutes: parsed.data.duration_minutes,
          venue_or_link: parsed.data.venue_or_link,
          what_to_bring: parsed.data.what_to_bring || null,
          contact_info: parsed.data.contact_info || null,
          panel_staff_ids: parsed.data.panel_staff_ids,
          status: "scheduled",
          applicant_response: "pending",
          response_token: token,
          created_by: user.id,
        })
        .select("id")
        .single();
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      savedId = inserted?.id ?? null;
    }

    // Update parent application status
    if (parsed.data.application_type === "student") {
      await admin
        .from("admission_applications")
        .update({ status: "interview_scheduled" })
        .eq("id", parsed.data.application_id);
    } else {
      await admin
        .from("vacancy_applications")
        .update({ status: "interview", reviewed_by: user.id })
        .eq("id", parsed.data.application_id);
    }

    // Send multilingual interview email straight away
    const tplKey = action === "reschedule" ? "rescheduled" : "scheduled";
    const { data: tpl } = await admin
      .from("interview_email_templates")
      .select("subject, body")
      .eq("template_key", tplKey)
      .eq("locale", parsed.data.locale)
      .maybeSingle();

    const origin =
      process.env.NEXT_PUBLIC_APP_URL ?? request.nextUrl.origin;
    const responseLink = `${origin}/interview/${token}`;
    const subject =
      tpl?.subject ??
      `Raudhatul Iman Academy — Interview ${
        action === "reschedule" ? "Rescheduled" : "Scheduled"
      }`;
    const bodyText = renderInterviewTemplate(
      tpl?.body ??
        "Assalamu Alaikum {{applicant_name}},\nDate & Time: {{date_time}}\nVenue/Link: {{venue_or_link}}\nWhat to bring: {{what_to_bring}}\nContact: {{contact_info}}\nRespond: {{response_link}}",
      {
        applicant_name: applicantName,
        date_time: slotDate.toLocaleString(),
        venue_or_link: parsed.data.venue_or_link,
        what_to_bring: parsed.data.what_to_bring || "Original credentials / ID",
        contact_info: parsed.data.contact_info || "School Admissions Office",
        response_link: responseLink,
      }
    );

    const recipients = new Set<string>();
    if (applicantEmail) recipients.add(applicantEmail);
    if (notifyParent && parentEmail) recipients.add(parentEmail);

    for (const email of recipients) {
      await sendParentEmail({ to: email, subject, text: bodyText });
    }

    await supabase.from("audit_logs").insert({
      actor_id: user.id,
      action: `interview_${tplKey}`,
      entity_type: "applicant_interviews",
      entity_id: savedId,
      details: {
        application_type: parsed.data.application_type,
        application_id: parsed.data.application_id,
        scheduled_at: slotDate.toISOString(),
        recipients: Array.from(recipients),
      },
    });

    return NextResponse.json({
      ok: true,
      interview_id: savedId,
      response_link: responseLink,
    });
  }

  if (action === "record_outcome") {
    const parsed = z
      .object({
        interview_id: z.string().uuid(),
        outcome: z.enum(["recommended", "not_recommended", "needs_followup"]),
        private_notes: z.string().max(3000).optional(),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Select a valid interview outcome." },
        { status: 400 }
      );
    }

    const { data: iv } = await admin
      .from("applicant_interviews")
      .select("id, application_type, application_id, panel_staff_ids")
      .eq("id", parsed.data.interview_id)
      .single();

    if (!iv) {
      return NextResponse.json({ error: "Interview not found." }, { status: 404 });
    }

    const onPanel =
      Array.isArray(iv.panel_staff_ids) &&
      iv.panel_staff_ids.includes(user.id);
    if (!isAdmin && !onPanel) {
      return NextResponse.json(
        { error: "Only Admin or assigned panel members can record outcomes." },
        { status: 403 }
      );
    }

    const { error } = await admin
      .from("applicant_interviews")
      .update({
        outcome: parsed.data.outcome,
        private_notes: parsed.data.private_notes ?? null,
        status: "completed",
        recorded_by: user.id,
        recorded_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", iv.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (iv.application_type === "student") {
      await admin
        .from("admission_applications")
        .update({ status: "interview_completed" })
        .eq("id", iv.application_id);
    }

    await supabase.from("audit_logs").insert({
      actor_id: user.id,
      action: "interview_outcome_recorded",
      entity_type: "applicant_interviews",
      entity_id: iv.id,
      details: { outcome: parsed.data.outcome },
    });

    return NextResponse.json({ ok: true });
  }

  if (action === "update_settings") {
    if (!isAdmin || user.aal !== "aal2") {
      return NextResponse.json({ error: "Admin 2FA required." }, { status: 403 });
    }
    const parsed = z
      .object({
        require_student_interview: z.boolean(),
        require_staff_interview: z.boolean(),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid settings." }, { status: 400 });
    }
    const { error } = await admin
      .from("school_settings")
      .update({
        require_student_interview: parsed.data.require_student_interview,
        require_staff_interview: parsed.data.require_staff_interview,
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "save_template") {
    if (!isAdmin || user.aal !== "aal2") {
      return NextResponse.json({ error: "Admin 2FA required." }, { status: 403 });
    }
    const parsed = z
      .object({
        template_key: z.enum([
          "scheduled",
          "rescheduled",
          "reminder_24h",
          "reminder_day",
        ]),
        locale: z.enum(["en", "ha", "ar"]),
        subject: z.string().min(2).max(200),
        body: z.string().min(5).max(4000),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid template." }, { status: 400 });
    }
    const { error } = await admin.from("interview_email_templates").upsert(
      {
        template_key: parsed.data.template_key,
        locale: parsed.data.locale,
        subject: parsed.data.subject,
        body: parsed.data.body,
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "template_key,locale" }
    );
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "send_due_reminders") {
    if (!isAdmin || user.aal !== "aal2") {
      return NextResponse.json({ error: "Admin 2FA required." }, { status: 403 });
    }
    const now = new Date();
    const in24h = new Date(now.getTime() + 25 * 60 * 60 * 1000);
    const { data: due } = await admin
      .from("applicant_interviews")
      .select("*")
      .eq("status", "scheduled")
      .gte("scheduled_at", now.toISOString())
      .lte("scheduled_at", in24h.toISOString());

    let sent24h = 0;
    let sentDay = 0;

    for (const iv of due ?? []) {
      const ivDate = new Date(iv.scheduled_at);
      const isSameDay = ivDate.toDateString() === now.toDateString();

      if (isSameDay && !iv.reminder_day_sent_at) {
        const recipients = [iv.applicant_email, iv.parent_email].filter(Boolean);
        for (const to of new Set(recipients)) {
          await sendParentEmail({
            to: String(to),
            subject: "Today: Your Interview at Raudhatul Iman Academy",
            text: `Assalamu Alaikum ${iv.applicant_name},\n\nYour interview is today at ${ivDate.toLocaleString()}.\nVenue/Link: ${iv.venue_or_link}`,
          });
        }
        await admin
          .from("applicant_interviews")
          .update({ reminder_day_sent_at: now.toISOString() })
          .eq("id", iv.id);
        sentDay++;
      } else if (!isSameDay && !iv.reminder_24h_sent_at) {
        const recipients = [iv.applicant_email, iv.parent_email].filter(Boolean);
        for (const to of new Set(recipients)) {
          await sendParentEmail({
            to: String(to),
            subject: "Reminder: Interview Tomorrow — Raudhatul Iman Academy",
            text: `Assalamu Alaikum ${iv.applicant_name},\n\nReminder: Your interview is tomorrow at ${ivDate.toLocaleString()}.\nVenue/Link: ${iv.venue_or_link}`,
          });
        }
        await admin
          .from("applicant_interviews")
          .update({ reminder_24h_sent_at: now.toISOString() })
          .eq("id", iv.id);
        sent24h++;
      }
    }

    return NextResponse.json({ ok: true, sent24h, sentDay });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
