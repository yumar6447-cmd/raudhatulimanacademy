"use client";

import { useState } from "react";
import { SchoolBankDetailsCard } from "@/components/SchoolBankDetailsCard";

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
  is_open?: boolean;
  places_remaining?: number | null;
}

interface AgreementInfo {
  title: string;
  version: string;
  body: string;
}

const SECTIONS = [
  { slug: "western", label: "Western Education" },
  { slug: "islamiyya", label: "Islamiyya Section" },
  { slug: "tahfiz", label: "Tahfiz Section" },
] as const;

export function AdmissionsForm({
  customFields,
  classOptions = [],
  agreement,
}: {
  customFields: CustomField[];
  classOptions?: ClassOption[];
  agreement?: AgreementInfo;
}) {
  const activeAgreement: AgreementInfo = agreement ?? {
    title: "Raudhatul Iman Academy — Registration Agreement",
    version: "1.0",
    body: "1. Abide by school rules, fee payment policy, attendance, discipline, and NDPA 2023 data & photo consent choices.",
  };

  // Agreement Gate state
  const [readChecked, setReadChecked] = useState(false);
  const [agreementDecision, setAgreementDecision] = useState<
    "pending" | "agreed" | "disagreed"
  >("pending");
  const [agreedByName, setAgreedByName] = useState("");
  const [agreedAtIso, setAgreedAtIso] = useState<string | null>(null);

  const [sections, setSections] = useState<string[]>(["western"]);
  const [requestedClasses, setRequestedClasses] = useState<
    Record<string, string>
  >({});
  const [isReturning, setIsReturning] = useState(false);
  const [existingAdmNo, setExistingAdmNo] = useState("");
  const [isExistingParent, setIsExistingParent] = useState(false);
  const [existingParentEmail, setExistingParentEmail] = useState("");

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
  const [relationshipOther, setRelationshipOther] = useState("");
  const [photoConsent, setPhotoConsent] = useState(false);
  const [dataConsent, setDataConsent] = useState(false);

  // Payment receipt (private, JPEG/PNG <= 2MB, Unverified until Admin checks)
  const [receiptPath, setReceiptPath] = useState("");
  const [receiptName, setReceiptName] = useState("");
  const [receiptUploading, setReceiptUploading] = useState(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);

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

  async function handleReceiptChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setReceiptError(null);
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setReceiptError("Only JPEG or PNG images are allowed.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setReceiptError("Payment receipt must be 2 MB or smaller.");
      return;
    }
    setReceiptUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admissions/receipt", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setReceiptError(data.error ?? "Receipt upload failed.");
      } else {
        setReceiptPath(data.path);
        setReceiptName(file.name);
      }
    } catch {
      setReceiptError("Network error while uploading receipt.");
    } finally {
      setReceiptUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setResult(null);

    if (agreementDecision !== "agreed") {
      setResult({
        ok: false,
        text: "You must read and agree to the Registration Agreement first.",
      });
      return;
    }
    if (relationship === "Other" && !relationshipOther.trim()) {
      setResult({
        ok: false,
        text: "Please specify your relationship under 'Other'.",
      });
      return;
    }
    if (!receiptPath) {
      setResult({
        ok: false,
        text: "Please upload your payment receipt (JPEG or PNG, max 2 MB).",
      });
      return;
    }

    setSubmitting(true);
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
            email: isExistingParent ? existingParentEmail : email,
            occupation,
            address: parentAddress || address,
            relationship,
            photo_consent: photoConsent,
            data_consent: dataConsent,
          },
          agreement: {
            version: activeAgreement.version,
            agreed_by_name: agreedByName.trim() || fatherName || guardianName || "Parent",
            read_confirmed: readChecked,
            accepted: true,
          },
          receipt_path: receiptPath,
          existing_parent_email: isExistingParent
            ? existingParentEmail
            : undefined,
          other_details: {
            ...(relationship === "Other"
              ? { relationship_other: relationshipOther.trim() }
              : {}),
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
          text: `Application submitted (Status: Pending · Ref: ${data.reference}). Your payment receipt is marked Unverified until checked by the school Admin. Portal access starts only after approval.`,
        });
      }
    } catch {
      setResult({ ok: false, text: "Network error. Please try again." });
    } finally {
      setSubmitting(false);
    }
  }

  // Step 0: Mandatory Agreement Gate
  if (agreementDecision === "disagreed") {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center shadow-sm">
        <h2 className="text-lg font-bold text-red-900">
          Registration Stopped
        </h2>
        <p className="mt-2 text-sm text-red-800">
          You chose <strong>Disagree</strong> with the registration agreement,
          so registration cannot continue.
        </p>
        <button
          type="button"
          onClick={() => setAgreementDecision("pending")}
          className="mt-4 rounded-xl bg-brand-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-blue-700"
        >
          Review Agreement Again
        </button>
      </div>
    );
  }

  if (agreementDecision === "pending") {
    return (
      <section className="rounded-2xl border border-brand-blue-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h2 className="text-xl font-bold text-brand-blue-900">
            {activeAgreement.title}
          </h2>
          <span className="rounded-full bg-brand-blue-50 px-3 py-1 text-xs font-bold text-brand-blue-800">
            Version {activeAgreement.version}
          </span>
        </div>

        <div className="mt-4 max-h-72 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
          {activeAgreement.body}
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Parent / Guardian Full Name (saved with agreement date &amp; time) *
            </label>
            <input
              type="text"
              value={agreedByName}
              onChange={(e) => setAgreedByName(e.target.value)}
              placeholder="Enter your full name"
              className="mt-1 w-full max-w-md rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <label className="flex cursor-pointer items-start gap-2 text-sm font-medium text-slate-800">
            <input
              type="checkbox"
              checked={readChecked}
              onChange={(e) => setReadChecked(e.target.checked)}
              className="mt-1"
            />
            <span>
              I have read and understood the academy registration agreement
              (version {activeAgreement.version}).
            </span>
          </label>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              disabled={!readChecked || agreedByName.trim().length < 2}
              onClick={() => {
                setAgreedAtIso(new Date().toISOString());
                setAgreementDecision("agreed");
              }}
              className="rounded-xl bg-brand-green-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-green-700 disabled:opacity-50"
            >
              Agree &amp; Continue to Registration
            </button>
            <button
              type="button"
              onClick={() => setAgreementDecision("disagreed")}
              className="rounded-xl border border-red-300 bg-white px-6 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50"
            >
              Disagree
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <div className="rounded-xl border border-brand-green-200 bg-brand-green-50/70 px-4 py-3 text-xs text-brand-green-900">
        <strong>Agreement Accepted:</strong> {agreedByName} · Version{" "}
        {activeAgreement.version} ·{" "}
        {agreedAtIso ? new Date(agreedAtIso).toLocaleString() : ""}
      </div>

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

      {/* Official Bank Details & Receipt Upload */}
      <SchoolBankDetailsCard />

      <fieldset className="rounded-2xl border border-amber-200 bg-amber-50/40 p-5">
        <legend className="px-2 text-sm font-bold text-amber-900">
          1. Payment Receipt (Required — JPEG or PNG, Max 2 MB)
        </legend>
        <p className="mt-1 text-xs text-slate-700">
          Your receipt is stored privately and marked{" "}
          <strong>Unverified</strong> until checked by the Bursar or Admin.
        </p>
        <input
          type="file"
          required={!receiptPath}
          accept="image/jpeg,image/png"
          onChange={handleReceiptChange}
          className="mt-3 block text-xs text-slate-700"
        />
        {receiptUploading && (
          <p className="mt-1 text-xs font-medium text-brand-blue-700">
            Uploading receipt securely…
          </p>
        )}
        {receiptName && (
          <p className="mt-1 text-xs font-semibold text-brand-green-800">
            Uploaded: {receiptName} (Status: Unverified)
          </p>
        )}
        {receiptError && (
          <p className="mt-1 text-xs font-semibold text-red-700">
            {receiptError}
          </p>
        )}
      </fieldset>

      {/* Section Selection */}
      <fieldset className="rounded-2xl border border-brand-blue-100 bg-brand-blue-50/40 p-5">
        <legend className="px-2 text-sm font-bold text-brand-blue-900">
          2. Section(s), Class &amp; Registration Type
        </legend>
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
                      <option
                        key={cls.id}
                        value={cls.id}
                        disabled={cls.is_open === false}
                      >
                        {cls.name}
                        {cls.is_open === false
                          ? " (Closed)"
                          : cls.places_remaining !== null &&
                            cls.places_remaining !== undefined
                          ? ` (${cls.places_remaining} places left)`
                          : ""}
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
          3. Student Details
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
          4. Parent / Guardian &amp; Consent
        </legend>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-brand-blue-200 bg-brand-blue-50/50 px-3 py-2 text-xs font-semibold text-brand-blue-900">
          <input
            type="checkbox"
            checked={isExistingParent}
            onChange={(e) => setIsExistingParent(e.target.checked)}
          />
          I already have a child at Raudhatul Iman Academy (link to my existing
          parent account)
        </label>

        {isExistingParent && (
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Existing Parent Portal Email *
            </label>
            <input
              type="email"
              required
              value={existingParentEmail}
              onChange={(e) => setExistingParentEmail(e.target.value)}
              placeholder="parent@example.com"
              className="mt-1 w-full max-w-md rounded-xl border border-brand-blue-300 px-3 py-2 text-sm"
            />
          </div>
        )}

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
            <select
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="Father">Father</option>
              <option value="Mother">Mother</option>
              <option value="Guardian">Guardian</option>
              <option value="Other">Other (Please specify)</option>
            </select>
            {relationship === "Other" && (
              <input
                type="text"
                required
                value={relationshipOther}
                onChange={(e) => setRelationshipOther(e.target.value)}
                placeholder="Please specify relationship *"
                className="mt-2 w-full rounded-xl border border-amber-400 px-3 py-2 text-sm"
              />
            )}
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
          {!isExistingParent && (
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Email Address (used for Parent Portal after approval) *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}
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
              photos/videos in the Media Gallery and annual highlights.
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

      {customFields.length > 0 && (
        <fieldset className="space-y-4 rounded-2xl border border-brand-blue-100 bg-white p-5">
          <legend className="px-2 text-sm font-bold text-brand-blue-900">
            5. Additional School Questions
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
        disabled={submitting || sections.length === 0 || !receiptPath}
        className="rounded-xl bg-brand-green-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-green-700 disabled:opacity-60"
      >
        {submitting ? "Submitting Application..." : "Submit Application"}
      </button>
    </form>
  );
}
