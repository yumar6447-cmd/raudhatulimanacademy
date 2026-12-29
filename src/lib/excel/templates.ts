export type ExcelCategory =
  | "student"
  | "academic"
  | "financial"
  | "staff"
  | "store";

export interface TemplateColumn {
  key: string;
  label: string;
  required: boolean;
  example: string;
  allowedValues?: string[];
  notes: string;
}

export interface ExcelTemplateSpec {
  key: string;
  category: ExcelCategory;
  title: string;
  description: string;
  columns: TemplateColumn[];
}

export const EXCEL_TEMPLATES: ExcelTemplateSpec[] = [
  // A. Student Management
  {
    key: "student_registration",
    category: "student",
    title: "Student Registration",
    description:
      "Register new students with section(s), class, and parent/guardian link.",
    columns: [
      { key: "full_name", label: "Full Name", required: true, example: "Amina Ibrahim", notes: "Student full legal name" },
      { key: "gender", label: "Gender", required: true, example: "female", allowedValues: ["male", "female"], notes: "male or female" },
      { key: "sections", label: "Sections", required: true, example: "western,islamiyya", notes: "Comma-separated: western, islamiyya, tahfiz" },
      { key: "class_name", label: "Class", required: false, example: "Primary 3", notes: "Must match existing class name" },
      { key: "parent_name", label: "Parent Name", required: true, example: "Ibrahim Musa", notes: "Father, mother, or guardian name" },
      { key: "parent_email", label: "Parent Email", required: true, example: "ibrahim.musa@example.com", notes: "Used for Parent Portal login" },
      { key: "parent_phone", label: "Parent Phone", required: true, example: "08030001122", notes: "Active contact phone" },
      { key: "student_email", label: "Student Email (Optional)", required: false, example: "", notes: "Leave blank to auto-generate" },
    ],
  },
  {
    key: "student_personal_info",
    category: "student",
    title: "Student Personal Information",
    description: "Update DOB, address, state, LGA, and emergency contacts by admission number.",
    columns: [
      { key: "admission_number", label: "Admission Number", required: true, example: "RIA/2026/0001", notes: "Existing admission number" },
      { key: "full_name", label: "Full Name", required: true, example: "Amina Ibrahim", notes: "Updated full name" },
      { key: "dob", label: "Date of Birth", required: false, example: "2014-05-12", notes: "YYYY-MM-DD" },
      { key: "address", label: "Address", required: false, example: "Fulani Road, Kaduna", notes: "Home address" },
      { key: "state", label: "State", required: false, example: "Kaduna", notes: "State of origin/residence" },
      { key: "lga", label: "LGA", required: false, example: "Chikun", notes: "Local Government Area" },
      { key: "emergency_contact", label: "Emergency Contact", required: false, example: "08030001122", notes: "Name & phone" },
    ],
  },
  {
    key: "parent_guardian_info",
    category: "student",
    title: "Parent / Guardian Information",
    description: "Update parent/guardian contact details linked to student accounts.",
    columns: [
      { key: "parent_email", label: "Parent Email", required: true, example: "ibrahim.musa@example.com", notes: "Existing parent email" },
      { key: "full_name", label: "Parent Full Name", required: true, example: "Ibrahim Musa", notes: "Updated name" },
      { key: "phone", label: "Phone Number", required: true, example: "08030001122", notes: "Active phone" },
    ],
  },
  {
    key: "student_class_allocation",
    category: "student",
    title: "Student Class Allocation",
    description: "Allocate students to sections and classes for the active session.",
    columns: [
      { key: "admission_number", label: "Admission Number", required: true, example: "RIA/2026/0001", notes: "Existing admission number" },
      { key: "section", label: "Section", required: true, example: "western", allowedValues: ["western", "islamiyya", "tahfiz"], notes: "western, islamiyya, or tahfiz" },
      { key: "class_name", label: "Class Name", required: true, example: "JSS 1", notes: "Exact class name" },
    ],
  },
  {
    key: "student_promotion_transfer",
    category: "student",
    title: "Student Promotion & Transfer",
    description: "Promote, demote, or transfer students with lifecycle status.",
    columns: [
      { key: "admission_number", label: "Admission Number", required: true, example: "RIA/2026/0001", notes: "Existing admission number" },
      { key: "action_status", label: "Lifecycle Status", required: true, example: "promoted", allowedValues: ["active", "promoted", "transferred", "returning", "graduated", "suspended", "withdrawn"], notes: "Allowed lifecycle status" },
      { key: "target_class", label: "Target Class (Optional)", required: false, example: "JSS 2", notes: "New class name if moving" },
      { key: "notes", label: "Notes", required: false, example: "Promoted for 2026/2027", notes: "Reason/remarks" },
    ],
  },

  // B. Academic Management
  {
    key: "courses_subjects",
    category: "academic",
    title: "Courses & Subjects",
    description: "Create subjects per section and optional class.",
    columns: [
      { key: "section", label: "Section", required: true, example: "western", allowedValues: ["western", "islamiyya", "tahfiz"], notes: "western, islamiyya, or tahfiz" },
      { key: "class_name", label: "Class Name (Optional)", required: false, example: "JSS 1", notes: "Leave blank for all classes in section" },
      { key: "name", label: "Subject Name", required: true, example: "Mathematics", notes: "Subject title" },
      { key: "code", label: "Subject Code", required: false, example: "MTH101", notes: "Optional short code" },
    ],
  },
  {
    key: "learning_materials",
    category: "academic",
    title: "Learning Materials",
    description: "Bulk post lesson records or study material links for a class.",
    columns: [
      { key: "section", label: "Section", required: true, example: "western", allowedValues: ["western", "islamiyya", "tahfiz"], notes: "Section slug" },
      { key: "class_name", label: "Class Name", required: true, example: "Primary 4", notes: "Target class" },
      { key: "title", label: "Title", required: true, example: "Week 2 Fractions Lesson", notes: "Lesson title" },
      { key: "description", label: "Details / Link", required: true, example: "Read chapter 3 pages 12-18", notes: "Lesson summary" },
    ],
  },
  {
    key: "assignments",
    category: "academic",
    title: "Assignments",
    description: "Bulk import homework and class assignments with due dates.",
    columns: [
      { key: "section", label: "Section", required: true, example: "western", allowedValues: ["western", "islamiyya", "tahfiz"], notes: "Section slug" },
      { key: "class_name", label: "Class Name", required: true, example: "Primary 4", notes: "Target class" },
      { key: "title", label: "Assignment Title", required: true, example: "English Comprehension", notes: "Title" },
      { key: "description", label: "Instructions", required: true, example: "Answer questions 1 to 5", notes: "Homework instructions" },
      { key: "due_date", label: "Due Date", required: false, example: "2026-12-31", notes: "YYYY-MM-DD" },
    ],
  },
  {
    key: "exam_questions",
    category: "academic",
    title: "Examination Questions",
    description: "Prepare structured exam question banks per subject & class.",
    columns: [
      { key: "subject", label: "Subject", required: true, example: "Mathematics", notes: "Subject name" },
      { key: "class_name", label: "Class Name", required: true, example: "JSS 1", notes: "Target class" },
      { key: "question", label: "Question Text", required: true, example: "Solve 2x + 4 = 10", notes: "Question" },
      { key: "marks", label: "Marks", required: true, example: "5", notes: "Numeric mark" },
    ],
  },
  {
    key: "exam_records",
    category: "academic",
    title: "Examination Records",
    description: "Import exam attendance/sitting records.",
    columns: [
      { key: "admission_number", label: "Admission Number", required: true, example: "RIA/2026/0001", notes: "Student admission number" },
      { key: "subject", label: "Subject", required: true, example: "Mathematics", notes: "Subject name" },
      { key: "status", label: "Sitting Status", required: true, example: "sat", allowedValues: ["sat", "absent", "exempted"], notes: "sat, absent, or exempted" },
    ],
  },
  {
    key: "student_results_grades",
    category: "academic",
    title: "Student Results & Grades",
    description: "Import 1st CA, 2nd CA, and Exam scores per student and subject.",
    columns: [
      { key: "admission_number", label: "Admission Number", required: true, example: "RIA/2026/0001", notes: "Student admission number" },
      { key: "subject", label: "Subject", required: true, example: "Mathematics", notes: "Subject name" },
      { key: "first_term", label: "1st CA", required: true, example: "18", notes: "0-100" },
      { key: "second_term", label: "2nd CA", required: true, example: "17", notes: "0-100" },
      { key: "exam", label: "Examination", required: true, example: "52", notes: "0-100" },
    ],
  },
  {
    key: "attendance_records",
    category: "academic",
    title: "Attendance Records",
    description: "Import daily student attendance.",
    columns: [
      { key: "admission_number", label: "Admission Number", required: true, example: "RIA/2026/0001", notes: "Student admission number" },
      { key: "section", label: "Section", required: true, example: "western", allowedValues: ["western", "islamiyya", "tahfiz"], notes: "Section slug" },
      { key: "attendance_date", label: "Date", required: true, example: "2026-12-29", notes: "YYYY-MM-DD" },
      { key: "status", label: "Status", required: true, example: "present", allowedValues: ["present", "absent", "late", "excused"], notes: "present, absent, late, or excused" },
    ],
  },
  {
    key: "timetables",
    category: "academic",
    title: "Timetables",
    description: "Import class timetable slots.",
    columns: [
      { key: "class_name", label: "Class Name", required: true, example: "JSS 1", notes: "Class" },
      { key: "day", label: "Day", required: true, example: "Monday", allowedValues: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], notes: "Day of week" },
      { key: "time_slot", label: "Time Slot", required: true, example: "08:00 - 08:45", notes: "Start - End" },
      { key: "subject", label: "Subject", required: true, example: "English Language", notes: "Subject" },
    ],
  },
  {
    key: "certificates",
    category: "academic",
    title: "Certificates",
    description: "Issue verifiable QR certificates in bulk.",
    columns: [
      { key: "holder_name", label: "Recipient Full Name", required: true, example: "Amina Ibrahim", notes: "Full name on certificate" },
      { key: "credential_type", label: "Type", required: true, example: "certificate", allowedValues: ["certificate", "student_id", "staff_id"], notes: "certificate, student_id, or staff_id" },
    ],
  },

  // C. Financial Management
  {
    key: "student_payments",
    category: "financial",
    title: "Student Payments",
    description: "Import confirmed physical/bank payments against invoices.",
    columns: [
      { key: "admission_number", label: "Admission Number", required: true, example: "RIA/2026/0001", notes: "Student admission number" },
      { key: "amount_naira", label: "Amount (₦)", required: true, example: "15000", notes: "Numeric Naira amount" },
      { key: "method", label: "Method", required: true, example: "bank_transfer", allowedValues: ["cash", "bank_transfer", "pos"], notes: "cash, bank_transfer, or pos" },
      { key: "reference", label: "Reference", required: true, example: "FCMB-2026-0091", notes: "Unique teller/POS reference" },
    ],
  },
  {
    key: "school_fees",
    category: "financial",
    title: "School Fees Breakdown",
    description: "Import fee breakdowns by section, class, and fee type.",
    columns: [
      { key: "fee_type", label: "Fee Type", required: true, example: "western", allowedValues: ["reg_1_section", "reg_2_sections", "reg_3_sections", "returning_student", "western", "islamiyya", "tahfiz", "book", "other"], notes: "Fee category" },
      { key: "custom_name", label: "Description", required: true, example: "Termly Tuition", notes: "Fee label" },
      { key: "section", label: "Section", required: false, example: "western", notes: "Optional section slug" },
      { key: "amount_naira", label: "Amount (₦)", required: true, example: "15000", notes: "Numeric Naira amount" },
    ],
  },
  {
    key: "outstanding_payments",
    category: "financial",
    title: "Outstanding Payments / Arrears",
    description: "Add arrears or outstanding balances to student invoices.",
    columns: [
      { key: "admission_number", label: "Admission Number", required: true, example: "RIA/2026/0001", notes: "Student admission number" },
      { key: "description", label: "Description", required: true, example: "Previous Term Arrears", notes: "Item description" },
      { key: "amount_naira", label: "Amount (₦)", required: true, example: "5000", notes: "Numeric Naira amount" },
    ],
  },
  {
    key: "payment_history",
    category: "financial",
    title: "Payment History Audit",
    description: "Template format matching exported payment history.",
    columns: [
      { key: "admission_number", label: "Admission Number", required: true, example: "RIA/2026/0001", notes: "Student admission number" },
      { key: "amount_naira", label: "Amount (₦)", required: true, example: "10000", notes: "Amount" },
      { key: "reference", label: "Reference", required: true, example: "REF-001", notes: "Unique reference" },
      { key: "paid_date", label: "Paid Date", required: false, example: "2026-12-29", notes: "YYYY-MM-DD" },
    ],
  },

  // D. Staff Management
  {
    key: "staff_registration",
    category: "staff",
    title: "Staff Registration",
    description: "Bulk register Teachers, Bursars, Facilitators, Staff, or Admins.",
    columns: [
      { key: "full_name", label: "Full Name", required: true, example: "Ustaz Yusuf Sani", notes: "Staff full name" },
      { key: "role", label: "Role", required: true, example: "teacher", allowedValues: ["teacher", "bursar", "staff", "facilitator", "admin"], notes: "teacher, bursar, staff, facilitator, or admin" },
      { key: "email", label: "Login Email", required: true, example: "yusuf.sani@raudhatulimanacademy.edu.ng", notes: "Unique email" },
      { key: "password", label: "Password", required: true, example: "StrongPass@2026", notes: "Min 6 characters" },
      { key: "phone", label: "Phone", required: false, example: "08030002211", notes: "Phone number" },
    ],
  },
  {
    key: "staff_personal_info",
    category: "staff",
    title: "Staff Personal Information",
    description: "Update existing staff phone or full name by email.",
    columns: [
      { key: "email", label: "Staff Email", required: true, example: "yusuf.sani@raudhatulimanacademy.edu.ng", notes: "Existing staff email" },
      { key: "full_name", label: "Full Name", required: true, example: "Ustaz Yusuf Sani", notes: "Updated name" },
      { key: "phone", label: "Phone", required: false, example: "08030002211", notes: "Updated phone" },
    ],
  },
  {
    key: "staff_department_position",
    category: "staff",
    title: "Staff Department & Position",
    description: "Assign staff/teachers to sections and classes.",
    columns: [
      { key: "teacher_email", label: "Staff Email", required: true, example: "yusuf.sani@raudhatulimanacademy.edu.ng", notes: "Existing staff email" },
      { key: "section", label: "Section", required: true, example: "western", allowedValues: ["western", "islamiyya", "tahfiz"], notes: "Section slug" },
      { key: "class_name", label: "Class Name", required: true, example: "Primary 3", notes: "Exact class name" },
    ],
  },
  {
    key: "staff_attendance",
    category: "staff",
    title: "Staff Attendance",
    description: "Import daily staff attendance records.",
    columns: [
      { key: "email", label: "Staff Email", required: true, example: "yusuf.sani@raudhatulimanacademy.edu.ng", notes: "Existing staff email" },
      { key: "attendance_date", label: "Date", required: true, example: "2026-12-29", notes: "YYYY-MM-DD" },
      { key: "status", label: "Status", required: true, example: "present", allowedValues: ["present", "absent", "late", "excused"], notes: "present, absent, late, or excused" },
    ],
  },

  // E. Store Management (Entrepreneurship / School Store)
  {
    key: "store_products",
    category: "store",
    title: "Product Registration & Inventory",
    description: "Prepare school/entrepreneurship product catalog & stock counts.",
    columns: [
      { key: "sku", label: "SKU / Code", required: true, example: "UNIF-001", notes: "Unique product code" },
      { key: "name", label: "Product Name", required: true, example: "School Uniform (Primary)", notes: "Product title" },
      { key: "category", label: "Category", required: true, example: "Uniforms", notes: "Product category" },
      { key: "price_naira", label: "Price (₦)", required: true, example: "4500", notes: "Unit price in Naira" },
      { key: "stock_qty", label: "Stock Qty", required: true, example: "50", notes: "Available quantity" },
    ],
  },
  {
    key: "store_orders_sales",
    category: "store",
    title: "Orders & Sales Records",
    description: "Validate and record school store orders/sales.",
    columns: [
      { key: "order_ref", label: "Order Reference", required: true, example: "ORD-2026-001", notes: "Unique order ref" },
      { key: "admission_number", label: "Student Admission No", required: true, example: "RIA/2026/0001", notes: "Buyer student" },
      { key: "sku", label: "Product SKU", required: true, example: "UNIF-001", notes: "Product code" },
      { key: "quantity", label: "Quantity", required: true, example: "2", notes: "Units sold" },
      { key: "total_naira", label: "Total (₦)", required: true, example: "9000", notes: "Total amount" },
    ],
  },
];

export function getTemplateByKey(key: string): ExcelTemplateSpec | undefined {
  return EXCEL_TEMPLATES.find((t) => t.key === key);
}
