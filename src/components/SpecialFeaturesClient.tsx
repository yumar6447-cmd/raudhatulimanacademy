"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface CompetitionRow {
  id: string;
  title: string;
  category: string;
  rankings_released: boolean;
  entries: Array<{
    id: string;
    contestant_name: string;
    section_name: string | null;
    total_score: number;
    judge_name: string | null;
  }>;
}

interface CredentialRow {
  id: string;
  token: string;
  holder_name: string;
  credential_type: string;
  issued_date: string;
  is_valid: boolean;
}

interface AwardRow {
  id: string;
  award_type: string;
  recipient_name: string;
  badge_title: string;
  period_label: string;
}

interface ElectionRow {
  id: string;
  title: string;
  position: string;
  is_open: boolean;
  candidates: Array<{ id: string; candidate_name: string }>;
}

export function SpecialFeaturesClient({
  isAdmin,
  isJudge,
  hijriDate,
  prayerTown,
  competitions,
  credentials,
  awards,
  elections,
}: {
  isAdmin: boolean;
  isJudge: boolean;
  hijriDate: string;
  prayerTown: string;
  competitions: CompetitionRow[];
  credentials: CredentialRow[];
  awards: AwardRow[];
  elections: ElectionRow[];
}) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<string | null>(null);

  // Musabaqa
  const [compTitle, setCompTitle] = useState("");
  const [compCat, setCompCat] = useState("Full Qur'an / Juz");
  const [scoreCompId, setScoreCompId] = useState(competitions[0]?.id ?? "");
  const [contestant, setContestant] = useState("");
  const [tajweed, setTajweed] = useState("30");
  const [memo, setMemo] = useState("50");
  const [voice, setVoice] = useState("15");

  // QR Credential
  const [credName, setCredName] = useState("");
  const [credType, setCredType] = useState<
    "student_id" | "staff_id" | "certificate"
  >("student_id");

  // Awards
  const [awardType, setAwardType] = useState<
    "student_of_month" | "staff_of_month" | "badge"
  >("student_of_month");
  const [awardRecipient, setAwardRecipient] = useState("");
  const [awardTitle, setAwardTitle] = useState("Student of the Month");
  const [awardPeriod, setAwardPeriod] = useState("December 2026");

  // SMS / WhatsApp reminder cost preview
  const [remChannel, setRemChannel] = useState<"whatsapp" | "sms">("whatsapp");
  const [remAudience, setRemAudience] = useState("Consenting Parents");
  const [remCount, setRemCount] = useState("50");
  const [remBody, setRemBody] = useState("");
  const [costEst, setCostEst] = useState<{
    unitCostNaira: number;
    totalCostNaira: number;
    configured: boolean;
  } | null>(null);

  async function post(payload: Record<string, unknown>, okMsg: string) {
    setFeedback(null);
    const res = await fetch("/api/special", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error ?? "Action failed.");
      return null;
    }
    setFeedback(okMsg);
    router.refresh();
    return data;
  }

  return (
    <div className="space-y-8">
      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-brand-green-200 bg-brand-green-50 px-4 py-3 text-sm font-medium text-brand-green-900"
        >
          {feedback}
        </div>
      )}

      {/* Hijri Calendar & Prayer Times + Highlights */}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-brand-green-200 bg-gradient-to-br from-brand-green-50 to-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wide text-brand-green-700">
            Hijri Calendar &amp; Prayer Times ({prayerTown})
          </p>
          <p className="mt-1 text-xl font-extrabold text-brand-green-900">
            {hijriDate}
          </p>
          <p className="mt-2 text-xs text-slate-600">
            Set exact daily prayer times for <strong>{prayerTown}</strong> in
            Admin settings when ready.
          </p>
        </section>

        <section className="rounded-2xl border border-brand-blue-200 bg-gradient-to-br from-brand-blue-50 to-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wide text-brand-blue-700">
            Annual Highlights &amp; Consent-Filtered Gallery
          </p>
          <p className="mt-1 text-sm text-slate-700">
            Only photos where parental photo consent is recorded are published.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              href="/gallery"
              className="rounded-lg bg-brand-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-blue-700"
            >
              Open Public Gallery →
            </Link>
            {(isAdmin || isJudge) && (
              <Link
                href="/portal/teacher/attendance"
                className="rounded-lg border border-brand-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-brand-blue-900"
              >
                Manual / QR Attendance →
              </Link>
            )}
          </div>
        </section>
      </div>

      {/* Badges, Student of the Month & Staff of the Month */}
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-blue-900">
          Badges, Student of the Month &amp; Staff of the Month
        </h2>
        {isAdmin && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              post(
                {
                  action: "create_award",
                  award_type: awardType,
                  recipient_name: awardRecipient,
                  badge_title: awardTitle,
                  period_label: awardPeriod,
                },
                "Recognition award published!"
              );
              setAwardRecipient("");
            }}
            className="mt-3 grid gap-2 sm:grid-cols-5"
          >
            <select
              value={awardType}
              onChange={(e) =>
                setAwardType(
                  e.target.value as
                    | "student_of_month"
                    | "staff_of_month"
                    | "badge"
                )
              }
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
            >
              <option value="student_of_month">Student of the Month</option>
              <option value="staff_of_month">Staff of the Month</option>
              <option value="badge">Badge</option>
            </select>
            <input
              type="text"
              required
              value={awardRecipient}
              onChange={(e) => setAwardRecipient(e.target.value)}
              placeholder="Recipient name"
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
            />
            <input
              type="text"
              required
              value={awardTitle}
              onChange={(e) => setAwardTitle(e.target.value)}
              placeholder="Title / Badge"
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
            />
            <input
              type="text"
              required
              value={awardPeriod}
              onChange={(e) => setAwardPeriod(e.target.value)}
              placeholder="Month / Term"
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
            />
            <button
              type="submit"
              className="rounded-lg bg-brand-green-600 px-3 py-2 text-xs font-semibold text-white"
            >
              Publish
            </button>
          </form>
        )}
        {awards.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">
            No awards published yet.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {awards.map((a) => (
              <div
                key={a.id}
                className="rounded-xl border border-amber-200 bg-amber-50/40 p-3 text-xs"
              >
                <p className="text-[10px] font-bold uppercase text-amber-800">
                  {a.badge_title} · {a.period_label}
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {a.recipient_name}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Musabaqa Scoreboard */}
      <section className="rounded-2xl border border-brand-green-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-green-900">
          Musabaqa Scoreboard (Judges &amp; Auto-Totals)
        </h2>
        {isAdmin && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              post(
                { action: "create_musabaqa", title: compTitle, category: compCat },
                "Musabaqa competition created."
              );
              setCompTitle("");
            }}
            className="mt-3 flex flex-wrap gap-2"
          >
            <input
              type="text"
              required
              value={compTitle}
              onChange={(e) => setCompTitle(e.target.value)}
              placeholder="Competition title"
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              required
              value={compCat}
              onChange={(e) => setCompCat(e.target.value)}
              placeholder="Category"
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="rounded-lg bg-brand-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
            >
              Create Competition
            </button>
          </form>
        )}

        {(isAdmin || isJudge) && competitions.length > 0 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              post(
                {
                  action: "add_musabaqa_score",
                  competition_id: scoreCompId || competitions[0].id,
                  contestant_name: contestant,
                  tajweed_score: Number(tajweed),
                  memorization_score: Number(memo),
                  voice_score: Number(voice),
                },
                "Judge score saved."
              );
              setContestant("");
            }}
            className="mt-4 grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-6"
          >
            <select
              value={scoreCompId || competitions[0]?.id}
              onChange={(e) => setScoreCompId(e.target.value)}
              className="rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
            >
              {competitions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={contestant}
              onChange={(e) => setContestant(e.target.value)}
              placeholder="Contestant"
              className="rounded border border-slate-300 px-2 py-1.5 text-xs"
            />
            <input
              type="number"
              value={tajweed}
              onChange={(e) => setTajweed(e.target.value)}
              placeholder="Tajweed"
              className="rounded border border-slate-300 px-2 py-1.5 text-xs"
            />
            <input
              type="number"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="Hifz"
              className="rounded border border-slate-300 px-2 py-1.5 text-xs"
            />
            <input
              type="number"
              value={voice}
              onChange={(e) => setVoice(e.target.value)}
              placeholder="Voice"
              className="rounded border border-slate-300 px-2 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="rounded bg-brand-green-600 px-3 py-1.5 text-xs font-semibold text-white"
            >
              Add Score
            </button>
          </form>
        )}

        <div className="mt-4 space-y-3">
          {competitions.map((c) => {
            const ranked = [...c.entries].sort(
              (a, b) => Number(b.total_score) - Number(a.total_score)
            );
            return (
              <div
                key={c.id}
                className="rounded-xl border border-slate-200 p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-brand-blue-900">
                    {c.title} — {c.category}
                  </p>
                  {isAdmin && !c.rankings_released && (
                    <button
                      type="button"
                      onClick={() =>
                        post(
                          { action: "release_musabaqa", competition_id: c.id },
                          "Rankings released!"
                        )
                      }
                      className="rounded-lg bg-brand-green-600 px-3 py-1 font-semibold text-white"
                    >
                      Release Rankings
                    </button>
                  )}
                </div>
                {ranked.length > 0 && (
                  <ol className="mt-2 space-y-1">
                    {ranked.map((r, idx) => (
                      <li key={r.id} className="flex justify-between">
                        <span>
                          #{idx + 1} <strong>{r.contestant_name}</strong>{" "}
                          <span className="text-slate-500">
                            (Judge: {r.judge_name ?? "—"})
                          </span>
                        </span>
                        <span className="font-mono font-bold text-brand-green-800">
                          {r.total_score}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* QR Student & Staff ID Cards / Certificates */}
      {isAdmin && (
        <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-brand-blue-900">
            QR ID Cards &amp; Certificates (Minimal Public Verification)
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              post(
                {
                  action: "create_qr_credential",
                  holder_name: credName,
                  credential_type: credType,
                },
                "QR credential issued."
              );
              setCredName("");
            }}
            className="mt-3 flex flex-wrap gap-2"
          >
            <input
              type="text"
              required
              value={credName}
              onChange={(e) => setCredName(e.target.value)}
              placeholder="Holder full name"
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            <select
              value={credType}
              onChange={(e) =>
                setCredType(
                  e.target.value as "student_id" | "staff_id" | "certificate"
                )
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="student_id">Student ID Card</option>
              <option value="staff_id">Staff ID Card</option>
              <option value="certificate">Certificate</option>
            </select>
            <button
              type="submit"
              className="rounded-lg bg-brand-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
            >
              Issue QR Credential
            </button>
          </form>
          {credentials.length > 0 && (
            <ul className="mt-3 divide-y divide-slate-100 text-xs">
              {credentials.map((cr) => (
                <li
                  key={cr.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                >
                  <span>
                    <strong>{cr.holder_name}</strong> ·{" "}
                    {cr.credential_type.replace("_", " ")} · {cr.issued_date}
                  </span>
                  <Link
                    href={`/verify-id/${cr.token}`}
                    className="font-semibold text-brand-blue-700 hover:underline"
                  >
                    Open Public Check →
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* WhatsApp / SMS Reminders with Cost Preview */}
      {isAdmin && (
        <section className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-amber-900">
            WhatsApp &amp; SMS Reminders (Consenting Recipients — Cost Preview First)
          </h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-4">
            <select
              value={remChannel}
              onChange={(e) =>
                setRemChannel(e.target.value as "whatsapp" | "sms")
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="sms">SMS</option>
            </select>
            <input
              type="text"
              value={remAudience}
              onChange={(e) => setRemAudience(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              placeholder="Consenting audience"
            />
            <input
              type="number"
              min={0}
              value={remCount}
              onChange={(e) => setRemCount(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              placeholder="Recipient count"
            />
            <button
              type="button"
              onClick={async () => {
                const res = await fetch("/api/special", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: "estimate_cost",
                    channel: remChannel,
                    recipient_count: Number(remCount),
                  }),
                });
                const data = await res.json();
                setCostEst(data);
              }}
              className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900"
            >
              Preview Cost
            </button>
          </div>
          {costEst && (
            <p className="mt-2 text-xs font-semibold text-slate-800">
              Estimated Cost:{" "}
              <span className="text-amber-800">
                ₦{costEst.totalCostNaira.toLocaleString()}
              </span>{" "}
              (₦{costEst.unitCostNaira}/message) · Provider Configured:{" "}
              {costEst.configured ? "Yes" : "No (draft only until keys added)"}
            </p>
          )}
          <textarea
            rows={2}
            value={remBody}
            onChange={(e) => setRemBody(e.target.value)}
            placeholder="Reminder message..."
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <button
            type="button"
            disabled={!remBody.trim()}
            onClick={() =>
              post(
                {
                  action: "save_campaign_draft",
                  channel: remChannel,
                  audience: remAudience,
                  message_body: remBody,
                  recipient_count: Number(remCount),
                },
                "Reminder saved as draft after cost preview."
              )
            }
            className="mt-2 rounded-lg bg-brand-blue-600 px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
          >
            Save Reminder Draft
          </button>
        </section>
      )}

      {/* Secret-Ballot Prefect Elections */}
      {elections.length > 0 && (
        <section className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-indigo-900">
            Prefect Elections (Secret Ballot)
          </h2>
          <div className="mt-3 space-y-3">
            {elections.map((el) => (
              <div
                key={el.id}
                className="rounded-xl border border-slate-200 p-4 text-xs"
              >
                <p className="font-bold text-slate-900">
                  {el.title} — {el.position}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {el.candidates.map((cand) => (
                    <button
                      key={cand.id}
                      type="button"
                      disabled={!el.is_open}
                      onClick={() =>
                        post(
                          {
                            action: "cast_secret_ballot",
                            election_id: el.id,
                            candidate_id: cand.id,
                          },
                          "Secret ballot recorded!"
                        )
                      }
                      className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 font-semibold text-indigo-900 hover:bg-indigo-100 disabled:opacity-50"
                    >
                      Vote: {cand.candidate_name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
