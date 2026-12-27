"use client";

import { useState } from "react";

interface CustomField {
  id: string;
  field_key: string;
  label: string;
  field_type: "text" | "textarea" | "select" | "date" | "checkbox";
  options: string[];
  is_required: boolean;
}

interface ClassOption {
  id: string;
  name: string;
  section_slug: string;
}

const SECTIONS = [
  { slug: "western", label: "Western Education" },
  { slug: "islamiyya", label: "Islamiyya Section" },
  { slug: "tahfiz", label: "Tahfiz Section" },
] as const;

export function AdmissionsForm({
  customFields,
  classOptions = [],
}: {
  customFields: CustomField[];
  classOptions?: ClassOption[];
}) {
  const [sections, setSections] = useState<string[]>(["western"]);
  const [requestedClasses, setRequestedClasses] = useState<Record<string, string>>({});
  const [isReturning, setIsReturning] = useState(false);
  const [existingAdmNo, setExistingAdmNo] = useState("");

  const [fullName, setFullName] = useState("");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [dob, setDob] = useState("");
  const [address, setAddress] = useState("");
  const [stateName, setStateName] = useState("");
  const [lga, setLga] = useState("");
  const [nationality, setNationality] = useState("Nigerian");
  const [previousSchool, setPreviousSchool] = useState("");
  const [healthNotes, setHealthNotes] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");

  const [fatherName, setFatherName] = useState("");
  const [motherName, setMotherName] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [occupation, setOccupation] = useState("");
  const [parentAddress, setParentAddress] = useState("");
  const [relationship, setRelationship] = useState("Father");
  const [photoConsent, setPhotoConsent] = useState(false);
  const [dataConsent, setDataConsent] = useState(false);

  const [customValues, setCustomValues] = useState<Record<string, unknown>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  function toggleSection(slug: string) {
    setSections((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setResult(null);

    try {
      const res = await fetch("/api/admissions/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student: {
            full_name: fullName,
            gender,
            dob,
            address,
            state: stateName,
            lga,
            nationality,
            previous_school: previousSchool,
            health_notes: healthNotes,
            emergency_contact: emergencyContact,
          },
          parent: {
            father_name: fatherName,
            mother_name: motherName,
            guardian_name: guardianName,
            phone,
            email,
            occupation,
            address: parentAddress || address,
            relationship,
            photo_consent: photoConsent,
            data_consent: dataConsent,
          },
          sections,
          requested_classes: requestedClasses,
          is_returning_student: isReturning,
          existing_admission_number: existingAdmNo,
          custom_fields: customValues,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setResult({
          ok: false,
          text: data.error ?? "Could not submit application.",
        });
      } else {
        setResult({
          ok: true,
          text: `Application submitted! Reference ID: ${data.reference}. The school Admin will review your application.`,
        });
      }
    } catch {
      setResult({ ok: false, text: "Network error. Please try again." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {result && (
        <div
          role="alert"
          className={`rounded-xl border px-4 py-3 text-sm ${
            result.ok
              ? "border-brand-green-200 bg-brand-green-50 text-brand-green-900"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {result.text}
        </div>
      )}

      {/* Section Selection */}
      <fieldset className="rounded-2xl border border-brand-blue-100 bg-brand-blue-50/40 p-5">
        <legend className="px-2 text-sm font-bold text-brand-blue-900">
          1. Section(s) &amp; Registration Type
        </legend>
        <p className="mt-1 text-xs text-slate-600">
          A student may join one, two, or all three sections under one profile
          and one combined fee account.
        </p>
        <div className="mt-3 space-y-2.5">
          {SECTIONS.map((s) => {
            const checked = sections.includes(s.slug);
            const secClasses = classOptions.filter(
              (c) => c.section_slug === s.slug
            );
            return (
              <div
                key={s.slug}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-blue-200 bg-white px-4 py-2.5"
              >
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSection(s.slug)}
                  />
                  {s.label}
                </label>

                {checked && (
                  <select
                    value={requestedClasses[s.slug] ?? ""}
                    onChange={(e) =>
                      setRequestedClasses((prev) => ({
                        ...prev,
                        [s.slug]: e.target.value,
                      }))
                    }
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
                  >
                    <option value="">
                      {secClasses.length > 0
                        ? `Select ${s.label} Class...`
                        : "No classes uploaded yet"}
                    </option>
                    {secClasses.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-800">
            <input
              type="checkbox"
              checked={isReturning}
              onChange={(e) => setIsReturning(e.target.checked)}
            />
            Returning Student Registration
          </label>
          {isReturning && (
            <input
              type="text"
              value={existingAdmNo}
              onChange={(e) => setExistingAdmNo(e.target.value)}
              placeholder="Existing Admission No. (e.g. RIA/2026/0001)"
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
            />
          )}
        </div>
      </fieldset>

      {/* Student Details */}
      <fieldset className="space-y-4 rounded-2xl border border-brand-blue-100 bg-white p-5">
        <legend className="px-2 text-sm font-bold text-brand-blue-900">
          2. Student Details
        </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Full Name *
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Gender *
            </label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as "male" | "female")}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Date of Birth *
            </label>
            <input
              type="date"
              required
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Nationality *
            </label>
            <input
              type="text"
              required
              value={nationality}
              onChange={(e) => setNationality(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              State *
            </label>
            <input
              type="text"
              required
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              LGA *
            </label>
            <input
              type="text"
              required
              value={lga}
              onChange={(e) => setLga(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              Home Address *
            </label>
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Previous School
            </label>
            <input
              type="text"
              value={previousSchool}
              onChange={(e) => setPreviousSchool(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Emergency Contact (Name &amp; Phone) *
            </label>
            <input
              type="text"
              required
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              Health / Medical Notes
            </label>
            <textarea
              rows={2}
              value={healthNotes}
              onChange={(e) => setHealthNotes(e.target.value)}
              placeholder="Allergies, conditions, or none"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      </fieldset>

      {/* Parent / Guardian Details */}
      <fieldset className="space-y-4 rounded-2xl border border-brand-green-100 bg-white p-5">
        <legend className="px-2 text-sm font-bold text-brand-green-900">
          3. Parent / Guardian &amp; Consent
        </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Father&apos;s Name
            </label>
            <input
              type="text"
              value={fatherName}
              onChange={(e) => setFatherName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Mother&apos;s Name
            </label>
            <input
              type="text"
              value={motherName}
              onChange={(e) => setMotherName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Guardian Name (if applicable)
            </label>
            <input
              type="text"
              value={guardianName}
              onChange={(e) => setGuardianName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Relationship *
            </label>
            <input
              type="text"
              required
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Phone Number *
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Email Address (used for Parent Portal) *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Occupation
            </label>
            <input
              type="text"
              value={occupation}
              onChange={(e) => setOccupation(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Parent Address
            </label>
            <input
              type="text"
              value={parentAddress}
              onChange={(e) => setParentAddress(e.target.value)}
              placeholder="Same as student if left blank"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="space-y-2 pt-2 text-xs text-slate-700">
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              checked={photoConsent}
              onChange={(e) => setPhotoConsent(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              I consent to the school publishing my child&apos;s school activity
              photos/videos in the Media Gallery.
            </span>
          </label>
          <label className="flex items-start gap-2 font-medium">
            <input
              type="checkbox"
              required
              checked={dataConsent}
              onChange={(e) => setDataConsent(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              I consent to Raudhatul Iman Academy processing this registration
              data in line with the Nigeria Data Protection Act (NDPA) 2023. *
            </span>
          </label>
        </div>
      </fieldset>

      {/* Admin-Configured Custom Fields */}
      {customFields.length > 0 && (
        <fieldset className="space-y-4 rounded-2xl border border-brand-blue-100 bg-white p-5">
          <legend className="px-2 text-sm font-bold text-brand-blue-900">
            4. Additional School Questions
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {customFields.map((f) => (
              <div key={f.id}>
                <label className="block text-xs font-semibold text-slate-700">
                  {f.label} {f.is_required ? "*" : ""}
                </label>
                <input
                  type={f.field_type === "date" ? "date" : "text"}
                  required={f.is_required}
                  onChange={(e) =>
                    setCustomValues({
                      ...customValues,
                      [f.field_key]: e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            ))}
          </div>
        </fieldset>
      )}

      <button
        type="submit"
        disabled={submitting || sections.length === 0}
        className="rounded-xl bg-brand-green-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-green-700 disabled:opacity-60"
      >
        {submitting ? "Submitting Application..." : "Submit Application"}
      </button>
    </form>
  );
}
