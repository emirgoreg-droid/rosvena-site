BEGIN;

ALTER TABLE public.profiles
  ALTER COLUMN first_name DROP DEFAULT,
  ALTER COLUMN last_name DROP DEFAULT,
  ALTER COLUMN phone SET NOT NULL;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_first_name_valid
    CHECK (
      char_length(btrim(first_name))
      BETWEEN 2 AND 100
      AND first_name !~ '[[:cntrl:]]'
    ),

  ADD CONSTRAINT profiles_last_name_valid
    CHECK (
      char_length(btrim(last_name))
      BETWEEN 2 AND 100
      AND last_name !~ '[[:cntrl:]]'
    ),

  ADD CONSTRAINT profiles_phone_valid
    CHECK (
      phone ~ '^[+]905[0-9]{9}$'
    );

COMMIT;
