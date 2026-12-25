-- ============================================================================
-- Raudhatul Iman Academy — Phase 5 Fees, Invoices, Payments, Receipts & Reversals
-- ============================================================================

CREATE TYPE public.fee_category AS ENUM (
  'reg_1_section',
  'reg_2_sections',
  'reg_3_sections',
  'returning_student',
  'western',
  'islamiyya',
  'tahfiz',
  'book',
  'other'
);

CREATE TYPE public.invoice_status AS ENUM ('draft', 'issued', 'partial', 'paid', 'void');
CREATE TYPE public.payment_method AS ENUM ('paystack', 'flutterwave', 'cash', 'bank_transfer', 'pos');
CREATE TYPE public.payment_status AS ENUM ('pending', 'verified', 'failed', 'reversed');
CREATE TYPE public.reversal_status AS ENUM ('pending', 'approved', 'rejected');

CREATE TABLE public.fee_structures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.academic_sessions(id) ON DELETE RESTRICT,
  term_id uuid NOT NULL REFERENCES public.terms(id) ON DELETE RESTRICT,
  fee_type public.fee_category NOT NULL,
  custom_name text,
  section_id uuid REFERENCES public.sections(id) ON DELETE SET NULL,
  class_id uuid REFERENCES public.classes(id) ON DELETE SET NULL,
  amount_kobo bigint NOT NULL CHECK (amount_kobo >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.student_discounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.academic_sessions(id) ON DELETE RESTRICT,
  term_id uuid NOT NULL REFERENCES public.terms(id) ON DELETE RESTRICT,
  discount_type text NOT NULL CHECK (discount_type IN ('scholarship', 'sibling', 'custom')),
  amount_kobo bigint NOT NULL CHECK (amount_kobo >= 0),
  reason text NOT NULL,
  approved_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE SEQUENCE IF NOT EXISTS public.invoice_seq START 1;

CREATE TABLE public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number text NOT NULL UNIQUE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  session_id uuid NOT NULL REFERENCES public.academic_sessions(id) ON DELETE RESTRICT,
  term_id uuid NOT NULL REFERENCES public.terms(id) ON DELETE RESTRICT,
  subtotal_kobo bigint NOT NULL DEFAULT 0,
  discount_kobo bigint NOT NULL DEFAULT 0,
  arrears_kobo bigint NOT NULL DEFAULT 0,
  total_kobo bigint NOT NULL DEFAULT 0,
  paid_kobo bigint NOT NULL DEFAULT 0,
  status public.invoice_status NOT NULL DEFAULT 'issued',
  issued_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, session_id, term_id)
);

CREATE TABLE public.invoice_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  fee_structure_id uuid REFERENCES public.fee_structures(id) ON DELETE SET NULL,
  description text NOT NULL,
  category text NOT NULL,
  amount_kobo bigint NOT NULL CHECK (amount_kobo >= 0),
  is_removed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  amount_kobo bigint NOT NULL CHECK (amount_kobo > 0),
  method public.payment_method NOT NULL,
  provider_reference text NOT NULL UNIQUE,
  status public.payment_status NOT NULL DEFAULT 'pending',
  received_by uuid REFERENCES public.profiles(id),
  paid_at timestamptz NOT NULL DEFAULT now(),
  raw_webhook jsonb
);

CREATE TABLE public.payment_reversals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES public.payments(id) ON DELETE RESTRICT,
  amount_kobo bigint NOT NULL CHECK (amount_kobo > 0),
  reason text NOT NULL,
  status public.reversal_status NOT NULL DEFAULT 'pending',
  requested_by uuid NOT NULL REFERENCES public.profiles(id),
  approved_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);

CREATE SEQUENCE IF NOT EXISTS public.receipt_seq START 1;

CREATE TABLE public.receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_number text NOT NULL UNIQUE,
  payment_id uuid NOT NULL UNIQUE REFERENCES public.payments(id) ON DELETE RESTRICT,
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  qr_verification_token text NOT NULL UNIQUE,
  issued_at timestamptz NOT NULL DEFAULT now()
);

-- Prevent deletion of payments and receipts
CREATE OR REPLACE FUNCTION public.prevent_financial_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Payments and receipts cannot be deleted; use payment_reversals instead';
END;
$$;

CREATE TRIGGER trg_payments_no_delete
  BEFORE DELETE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.prevent_financial_delete();

CREATE TRIGGER trg_receipts_no_delete
  BEFORE DELETE ON public.receipts
  FOR EACH ROW EXECUTE FUNCTION public.prevent_financial_delete();

-- Enable RLS
ALTER TABLE public.fee_structures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_discounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_reversals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "fee_structures_read" ON public.fee_structures FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "fee_structures_admin" ON public.fee_structures FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "discounts_read" ON public.student_discounts
  FOR SELECT USING (public.is_admin() OR public.is_bursar() OR public.is_parent_of(student_id));
CREATE POLICY "discounts_admin" ON public.student_discounts
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "invoices_read" ON public.invoices
  FOR SELECT USING (
    public.is_admin()
    OR public.is_bursar()
    OR public.is_parent_of(student_id)
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.profile_id = auth.uid())
  );
CREATE POLICY "invoices_write" ON public.invoices
  FOR ALL USING (public.is_admin() OR public.is_bursar()) WITH CHECK (public.is_admin() OR public.is_bursar());

CREATE POLICY "invoice_items_read" ON public.invoice_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.invoices i
      WHERE i.id = invoice_id
        AND (public.is_admin() OR public.is_bursar() OR public.is_parent_of(i.student_id) OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = i.student_id AND s.profile_id = auth.uid()))
    )
  );
CREATE POLICY "invoice_items_write" ON public.invoice_items
  FOR ALL USING (public.is_admin() OR public.is_bursar()) WITH CHECK (public.is_admin() OR public.is_bursar());

CREATE POLICY "payments_read" ON public.payments
  FOR SELECT USING (
    public.is_admin()
    OR public.is_bursar()
    OR public.is_parent_of(student_id)
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.profile_id = auth.uid())
  );
CREATE POLICY "payments_insert" ON public.payments
  FOR INSERT WITH CHECK (public.is_admin() OR public.is_bursar());

CREATE POLICY "reversals_read" ON public.payment_reversals
  FOR SELECT USING (public.is_admin() OR public.is_bursar());
CREATE POLICY "reversals_bursar_insert" ON public.payment_reversals
  FOR INSERT WITH CHECK (public.is_admin() OR public.is_bursar());
CREATE POLICY "reversals_admin_update" ON public.payment_reversals
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "receipts_read" ON public.receipts
  FOR SELECT USING (
    public.is_admin()
    OR public.is_bursar()
    OR public.is_parent_of(student_id)
    OR EXISTS (SELECT 1 FROM public.students s WHERE s.id = student_id AND s.profile_id = auth.uid())
  );
CREATE POLICY "receipts_write" ON public.receipts
  FOR INSERT WITH CHECK (public.is_admin() OR public.is_bursar());
