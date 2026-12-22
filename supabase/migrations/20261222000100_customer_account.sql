BEGIN;

CREATE TABLE public.customer_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 2 AND 50),
  recipient text NOT NULL CHECK (char_length(btrim(recipient)) BETWEEN 3 AND 150 AND recipient ~ '[^[:space:]] +[^[:space:]]'),
  phone text NOT NULL CHECK (phone ~ '^[+]905[0-9]{9}$'),
  city text NOT NULL CHECK (char_length(btrim(city)) BETWEEN 2 AND 30),
  district text NOT NULL CHECK (char_length(btrim(district)) BETWEEN 2 AND 80),
  neighborhood text NOT NULL CHECK (char_length(btrim(neighborhood)) BETWEEN 2 AND 100),
  street text NOT NULL CHECK (char_length(btrim(street)) BETWEEN 10 AND 500),
  postal_code text NOT NULL CHECK (postal_code ~ '^(0[1-9]|[1-7][0-9]|8[01])[0-9]{3}$'),
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK ((title || recipient || city || district || neighborhood || street) !~ '[[:cntrl:]]')
);
CREATE INDEX customer_addresses_owner ON public.customer_addresses(user_id, created_at, id);
CREATE UNIQUE INDEX customer_addresses_one_default ON public.customer_addresses(user_id) WHERE is_default;
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.customer_addresses FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.customer_addresses TO authenticated;
CREATE POLICY own_addresses ON public.customer_addresses FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- Doğrudan yazma izni yok. Sahibi yalnız oturum belirler.
CREATE FUNCTION public.change_customer_address(p_action text, p_id uuid, p_fields jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  owner_id uuid := auth.uid();
  was_default boolean;
BEGIN
  -- İlk adres dahil tüm işlemler aynı kullanıcı satırında sıraya girer.
  PERFORM 1 FROM public.profiles WHERE id = owner_id FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF p_action = 'add' AND p_id IS NULL THEN
    INSERT INTO public.customer_addresses
      (user_id,title,recipient,phone,city,district,neighborhood,street,postal_code,is_default)
    VALUES (owner_id,p_fields->>'title',p_fields->>'recipient',p_fields->>'phone',
      p_fields->>'city',p_fields->>'district',p_fields->>'neighborhood',p_fields->>'street',
      p_fields->>'postal_code', NOT EXISTS (
        SELECT 1 FROM public.customer_addresses WHERE user_id = owner_id
      ));
    RETURN true;
  END IF;

  SELECT is_default INTO was_default FROM public.customer_addresses
    WHERE user_id = owner_id AND id = p_id FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF p_action = 'edit' THEN
    UPDATE public.customer_addresses SET
      title=p_fields->>'title', recipient=p_fields->>'recipient', phone=p_fields->>'phone',
      city=p_fields->>'city', district=p_fields->>'district', neighborhood=p_fields->>'neighborhood',
      street=p_fields->>'street', postal_code=p_fields->>'postal_code'
    WHERE user_id = owner_id AND id = p_id;
  ELSIF p_action = 'default' THEN
    UPDATE public.customer_addresses SET is_default=false WHERE user_id=owner_id AND is_default;
    UPDATE public.customer_addresses SET is_default=true WHERE user_id=owner_id AND id=p_id;
  ELSIF p_action = 'delete' THEN
    DELETE FROM public.customer_addresses WHERE user_id=owner_id AND id=p_id;
    IF was_default THEN
      UPDATE public.customer_addresses SET is_default=true WHERE user_id=owner_id AND id=(
        SELECT id FROM public.customer_addresses WHERE user_id=owner_id ORDER BY created_at,id LIMIT 1
      );
    END IF;
  ELSE RETURN false;
  END IF;
  RETURN true;
END;
$$;

-- Yalnız değişen kanal güncellenir. Sözleşme bilgileri geçmişin aynen taşınan
-- anlık görüntüsüdür. account_settings yeni sözleşme kabulü değildir.
CREATE FUNCTION public.record_campaign_choice(p_channel text, p_allowed boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  owner_id uuid := auth.uid();
  previous public.customer_consents%ROWTYPE;
BEGIN
  IF p_channel IS NULL OR p_channel NOT IN ('email','sms') OR p_allowed IS NULL THEN RETURN false; END IF;
  PERFORM 1 FROM public.profiles WHERE id=owner_id FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  SELECT * INTO previous FROM public.customer_consents WHERE user_id=owner_id
    ORDER BY created_at DESC, id DESC LIMIT 1;
  IF NOT FOUND THEN RETURN false; END IF;
  IF (CASE WHEN p_channel='email' THEN previous.email_marketing ELSE previous.sms_marketing END) = p_allowed
    THEN RETURN true; END IF;
  INSERT INTO public.customer_consents
    (user_id,terms_accepted,privacy_acknowledged,terms_version,privacy_version,
     email_marketing,sms_marketing,source,created_at)
  VALUES (owner_id,previous.terms_accepted,previous.privacy_acknowledged,
    previous.terms_version,previous.privacy_version,
    CASE WHEN p_channel='email' THEN p_allowed ELSE previous.email_marketing END,
    CASE WHEN p_channel='sms' THEN p_allowed ELSE previous.sms_marketing END,
    'account_settings', greatest(clock_timestamp(),previous.created_at + interval '1 microsecond'));
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.change_customer_address(text,uuid,jsonb),
  public.record_campaign_choice(text,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.change_customer_address(text,uuid,jsonb),
  public.record_campaign_choice(text,boolean) TO authenticated;
COMMIT;
