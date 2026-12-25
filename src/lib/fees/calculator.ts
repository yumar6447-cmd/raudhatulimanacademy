export type FeeCategory =
  | "reg_1_section"
  | "reg_2_sections"
  | "reg_3_sections"
  | "returning_student"
  | "western"
  | "islamiyya"
  | "tahfiz"
  | "book"
  | "other";

export interface FeeStructureInput {
  id: string;
  fee_type: FeeCategory;
  custom_name: string | null;
  section_id: string | null;
  class_id: string | null;
  amount_kobo: number;
}

export interface StudentEnrollmentInput {
  section_id: string;
  section_slug: "western" | "islamiyya" | "tahfiz";
  class_id: string;
}

export interface CalculatedInvoiceLine {
  fee_structure_id: string | null;
  description: string;
  category: string;
  amount_kobo: number;
}

export interface CalculatedInvoice {
  items: CalculatedInvoiceLine[];
  subtotal_kobo: number;
  discount_kobo: number;
  arrears_kobo: number;
  total_kobo: number;
}

/**
 * Computes a single combined itemised invoice for a student across 1, 2, or 3 sections.
 * - Uses 2-section or 3-section package registration price when set instead of summing single prices.
 * - Deduplicates by fee_structure_id so the same item is never charged twice.
 */
export function calculateStudentInvoice(params: {
  enrollments: StudentEnrollmentInput[];
  feeStructures: FeeStructureInput[];
  isReturningStudent: boolean;
  discountKobo?: number;
  arrearsKobo?: number;
  entrepreneurshipItems?: Array<{ description: string; amount_kobo: number }>;
}): CalculatedInvoice {
  const {
    enrollments,
    feeStructures,
    isReturningStudent,
    discountKobo = 0,
    arrearsKobo = 0,
    entrepreneurshipItems = [],
  } = params;

  const items: CalculatedInvoiceLine[] = [];
  const seenFeeIds = new Set<string>();

  const addFee = (fee: FeeStructureInput | undefined, fallbackLabel: string) => {
    if (!fee || seenFeeIds.has(fee.id)) return;
    seenFeeIds.add(fee.id);
    items.push({
      fee_structure_id: fee.id,
      description: fee.custom_name || fallbackLabel,
      category: fee.fee_type,
      amount_kobo: fee.amount_kobo,
    });
  };

  const sectionCount = new Set(enrollments.map((e) => e.section_slug)).size;

  // 1. Registration / Returning fee (with 2-section and 3-section package preference)
  if (isReturningStudent) {
    addFee(
      feeStructures.find((f) => f.fee_type === "returning_student"),
      "Returning Student Registration"
    );
  } else if (sectionCount === 3) {
    const pkg3 = feeStructures.find((f) => f.fee_type === "reg_3_sections");
    if (pkg3) {
      addFee(pkg3, "3-Section Registration Package");
    } else {
      addFee(
        feeStructures.find((f) => f.fee_type === "reg_1_section"),
        "Registration Fee"
      );
    }
  } else if (sectionCount === 2) {
    const pkg2 = feeStructures.find((f) => f.fee_type === "reg_2_sections");
    if (pkg2) {
      addFee(pkg2, "2-Section Registration Package");
    } else {
      addFee(
        feeStructures.find((f) => f.fee_type === "reg_1_section"),
        "Registration Fee"
      );
    }
  } else if (sectionCount === 1) {
    addFee(
      feeStructures.find((f) => f.fee_type === "reg_1_section"),
      "1-Section Registration Fee"
    );
  }

  // 2. Section Tuition & Book Fees per joined section/class
  for (const enr of enrollments) {
    const tuition =
      feeStructures.find(
        (f) =>
          f.fee_type === enr.section_slug &&
          f.section_id === enr.section_id &&
          f.class_id === enr.class_id
      ) ??
      feeStructures.find(
        (f) =>
          f.fee_type === enr.section_slug &&
          f.section_id === enr.section_id &&
          !f.class_id
      );

    addFee(tuition, `${enr.section_slug.toUpperCase()} Section Fee`);

    const books = feeStructures.filter(
      (f) =>
        f.fee_type === "book" &&
        f.section_id === enr.section_id &&
        (!f.class_id || f.class_id === enr.class_id)
    );
    for (const b of books) {
      addFee(b, "Books Fee");
    }
  }

  // 3. Other school-wide or class-specific fees (uniform, exam, excursion, etc.)
  for (const other of feeStructures.filter((f) => f.fee_type === "other")) {
    const matchesSection =
      !other.section_id ||
      enrollments.some((e) => e.section_id === other.section_id);
    const matchesClass =
      !other.class_id || enrollments.some((e) => e.class_id === other.class_id);
    if (matchesSection && matchesClass) {
      addFee(other, "Other Fee");
    }
  }

  // 4. Entrepreneurship courses
  for (const ent of entrepreneurshipItems) {
    items.push({
      fee_structure_id: null,
      description: ent.description,
      category: "entrepreneurship",
      amount_kobo: ent.amount_kobo,
    });
  }

  const subtotal_kobo = items.reduce((sum, i) => sum + i.amount_kobo, 0);
  const appliedDiscount = Math.min(Math.max(0, discountKobo), subtotal_kobo);
  const total_kobo = Math.max(0, subtotal_kobo - appliedDiscount + arrearsKobo);

  return {
    items,
    subtotal_kobo,
    discount_kobo: appliedDiscount,
    arrears_kobo: arrearsKobo,
    total_kobo,
  };
}
