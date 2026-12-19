BEGIN;

CREATE OR REPLACE FUNCTION public.handle_new_rosvena_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  registration jsonb;
BEGIN
  SELECT raw_app_meta_data -> 'rosvena_registration'
  INTO registration
  FROM auth.users
  WHERE id = NEW.id;

  IF registration IS NULL
     OR jsonb_typeof(registration) IS DISTINCT FROM 'object'
  THEN
    RAISE EXCEPTION 'Authorized registration required';
  END IF;

  IF registration -> 'terms_accepted'
       IS DISTINCT FROM 'true'::jsonb
     OR registration -> 'privacy_acknowledged'
       IS DISTINCT FROM 'true'::jsonb
  THEN
    RAISE EXCEPTION 'Required acceptances missing';
  END IF;

  IF COALESCE(registration ->> 'phone', '')
       !~ '^[+]905[0-9]{9}$'
  THEN
    RAISE EXCEPTION 'Invalid phone number';
  END IF;

  IF char_length(
       COALESCE(registration ->> 'first_name', '')
     ) NOT BETWEEN 2 AND 100
     OR char_length(
       COALESCE(registration ->> 'last_name', '')
     ) NOT BETWEEN 2 AND 100
  THEN
    RAISE EXCEPTION 'Invalid customer name';
  END IF;

  INSERT INTO public.profiles (
    id, first_name, last_name, phone
  )
  VALUES (
    NEW.id,
    registration ->> 'first_name',
    registration ->> 'last_name',
    registration ->> 'phone'
  );

  INSERT INTO public.customer_consents (
    user_id,
    terms_accepted,
    privacy_acknowledged,
    email_marketing,
    sms_marketing,
    terms_version,
    privacy_version,
    source
  )
  VALUES (
    NEW.id,
    true,
    true,
    COALESCE(
      (registration -> 'email_marketing') = 'true'::jsonb,
      false
    ),
    COALESCE(
      (registration -> 'sms_marketing') = 'true'::jsonb,
      false
    ),
    registration ->> 'terms_version',
    registration ->> 'privacy_version',
    'registration'
  );

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_rosvena_user()
FROM PUBLIC, anon, authenticated;

DROP TRIGGER on_rosvena_user_created ON auth.users;

CREATE CONSTRAINT TRIGGER on_rosvena_user_created
AFTER INSERT ON auth.users
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_rosvena_user();

COMMIT;
