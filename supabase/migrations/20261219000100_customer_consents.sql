BEGIN;

CREATE TABLE public.customer_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  user_id UUID NOT NULL
    REFERENCES auth.users(id) ON DELETE CASCADE,

  terms_accepted BOOLEAN NOT NULL,

  privacy_acknowledged BOOLEAN NOT NULL,

  email_marketing BOOLEAN NOT NULL DEFAULT false,

  sms_marketing BOOLEAN NOT NULL DEFAULT false,

  terms_version TEXT NOT NULL
    CHECK (char_length(terms_version) BETWEEN 1 AND 50),

  privacy_version TEXT NOT NULL
    CHECK (char_length(privacy_version) BETWEEN 1 AND 50),

  source TEXT NOT NULL
    CHECK (source IN ('registration', 'account_settings')),

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT registration_required_acceptances
    CHECK (
      source <> 'registration'
      OR (terms_accepted AND privacy_acknowledged)
    )
);

CREATE INDEX customer_consents_user_created_idx
ON public.customer_consents (user_id, created_at DESC);

CREATE UNIQUE INDEX customer_consents_registration_idx
ON public.customer_consents (user_id)
WHERE source = 'registration';

ALTER TABLE public.customer_consents
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.customer_consents
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.customer_consents
TO authenticated;

GRANT SELECT, INSERT ON public.customer_consents
TO service_role;

CREATE POLICY "customer_consents_select_own"
ON public.customer_consents
FOR SELECT
TO authenticated
USING ((SELECT auth.uid()) = user_id);

COMMIT;
