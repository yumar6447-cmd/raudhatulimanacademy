"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface SubjectOption {
  id: string;
  name: string;
  section_id: string;
}

interface StudentOption {
  id: string;
  full_name: string;
  admission_number: string;
}

export function TeacherResultsAndTahfiz({
  sectionId,
  classId,
  subjects,
  students,
}: {
  sectionId: string;
  classId: string;
  subjects: SubjectOption[];
  students: StudentOption[];
}) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<string | null>(null);

  // Result entry state
  const [resStudent, setResStudent] = useState(students[0]?.id ?? "");
  const [resSubject, setResSubject] = useState(subjects[0]?.id ?? "");
  const [ca1, setCa1] = useState(0);
  const [ca2, setCa2] = useState(0);
  const [exam, setExam] = useState(0);

  // Tahfiz state
  const [tahStudent, setTahStudent] = useState(students[0]?.id ?? "");
  const [surah, setSurah] = useState("");
  const [ayahFrom, setAyahFrom] = useState(1);
  const [ayahTo, setAyahTo] = useState(10);
  const [juz, setJuz] = useState(1);
  const [newMem, setNewMem] = useState("");
  const [revision, setRevision] = useState("");
  const [tajweed, setTajweed] = useState(80);
  const [remarks, setRemarks] = useState("");

  // JPG Report Sheet Upload state
  const [sheetStudent, setSheetStudent] = useState(students[0]?.id ?? "");
  const [sheetTitle, setSheetTitle] = useState("Student Score & Report Sheet");
  const [sheetFile, setSheetFile] = useState<File | null>(null);

  async function saveResult(status: "draft" | "submitted") {
    setFeedback(null);
    const res = await fetch("/api/teacher/results", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        student_id: resStudent,
        section_id: sectionId,
        class_id: classId,
        subject_id: resSubject,
        ca1,
        ca2,
        exam,
        status,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error ?? "Failed to save result.");
      return;
    }
    setFeedback(`Result saved as ${status} (Total: ${data.total}, Grade: ${data.grade}).`);
    router.refresh();
  }

  async function saveTahfiz(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/teacher/tahfiz", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        student_id: tahStudent,
        surah,
        ayah_from: ayahFrom,
        ayah_to: ayahTo,
        juz,
        new_memorisation: newMem,
        revision,
        tajweed_score: tajweed,
        remarks,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error ?? "Failed to save Tahfiz log.");
      return;
    }
    setFeedback("Tahfiz progress recorded.");
    setSurah("");
    setNewMem("");
    setRevision("");
    setRemarks("");
    router.refresh();
  }

  return (
    <div className="mt-8 space-y-6">
      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-brand-green-200 bg-brand-green-50 px-4 py-3 text-sm font-medium text-brand-green-900"
        >
          {feedback}
        </div>
      )}

      {/* Result Entry */}
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-blue-900">
          Result Entry (Draft / Submit to Admin)
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-5">
          <select
            value={resStudent}
            onChange={(e) => setResStudent(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name}
              </option>
            ))}
          </select>
          <select
            value={resSubject}
            onChange={(e) => setResSubject(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            {subjects.map((sb) => (
              <option key={sb.id} value={sb.id}>
                {sb.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            max={100}
            value={ca1}
            onChange={(e) => setCa1(Number(e.target.value))}
            placeholder="CA1"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={0}
            max={100}
            value={ca2}
            onChange={(e) => setCa2(Number(e.target.value))}
            placeholder="CA2"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={0}
            max={100}
            value={exam}
            onChange={(e) => setExam(Number(e.target.value))}
            placeholder="Exam"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="mt-4 flex gap-3">
          <button
            type="button"
            onClick={() => saveResult("draft")}
            className="rounded-xl border border-brand-blue-200 px-4 py-2 text-xs font-semibold text-brand-blue-800"
          >
            Save Draft
          </button>
          <button
            type="button"
            onClick={() => saveResult("submitted")}
            className="rounded-xl bg-brand-blue-600 px-4 py-2 text-xs font-semibold text-white"
          >
            Submit for Admin Approval
          </button>
        </div>
      </section>

      {/* Tahfiz Tracking */}
      <section className="rounded-2xl border border-brand-green-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-green-900">
          Tahfiz Tracking (Surah, Ayah, Juz &amp; Tajweed)
        </h2>
        <form onSubmit={saveTahfiz} className="mt-4 grid gap-3 sm:grid-cols-3">
          <select
            value={tahStudent}
            onChange={(e) => setTahStudent(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            value={surah}
            onChange={(e) => setSurah(e.target.value)}
            placeholder="Surah (e.g. Al-Mulk)"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={1}
            max={30}
            value={juz}
            onChange={(e) => setJuz(Number(e.target.value))}
            placeholder="Juz (1-30)"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={1}
            value={ayahFrom}
            onChange={(e) => setAyahFrom(Number(e.target.value))}
            placeholder="Ayah From"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={1}
            value={ayahTo}
            onChange={(e) => setAyahTo(Number(e.target.value))}
            placeholder="Ayah To"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={0}
            max={100}
            value={tajweed}
            onChange={(e) => setTajweed(Number(e.target.value))}
            placeholder="Tajweed Score (0-100)"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={newMem}
            onChange={(e) => setNewMem(e.target.value)}
            placeholder="New Memorisation"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={revision}
            onChange={(e) => setRevision(e.target.value)}
            placeholder="Revision"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Teacher Remarks"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="w-fit rounded-xl bg-brand-green-600 px-5 py-2 text-sm font-semibold text-white sm:col-span-3"
          >
            Save Tahfiz Log
          </button>
        </form>
      </section>

      {/* Upload Student Score & Report Sheet as JPG */}
      <section className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-brand-blue-900">
          Upload Student Score &amp; Report Sheet (JPG / PNG)
        </h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!sheetFile) return;
            setFeedback("Uploading report sheet...");
            const fd = new FormData();
            fd.append("student_id", sheetStudent);
            fd.append("section_id", sectionId);
            fd.append("class_id", classId);
            fd.append("title", sheetTitle);
            fd.append("image", sheetFile);
            const res = await fetch("/api/report-sheets", {
              method: "POST",
              body: fd,
            });
            const data = await res.json();
            if (!res.ok) {
              setFeedback(data.error ?? "Upload failed.");
            } else {
              setFeedback("Student JPG report sheet uploaded successfully.");
              setSheetFile(null);
              router.refresh();
            }
          }}
          className="mt-4 grid gap-3 sm:grid-cols-3"
        >
          <select
            value={sheetStudent}
            onChange={(e) => setSheetStudent(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            value={sheetTitle}
            onChange={(e) => setSheetTitle(e.target.value)}
            placeholder="Report Sheet Title"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="file"
            required
            accept=".jpg,.jpeg,.png,image/jpeg,image/png"
            onChange={(e) => setSheetFile(e.target.files?.[0] ?? null)}
            className="text-xs text-slate-700"
          />
          <button
            type="submit"
            className="w-fit rounded-xl bg-brand-blue-600 px-5 py-2 text-sm font-semibold text-white sm:col-span-3"
          >
            Upload JPG Report Sheet
          </button>
        </form>
      </section>
    </div>
  );
}
