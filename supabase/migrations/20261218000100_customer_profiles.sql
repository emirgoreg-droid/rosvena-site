
BEGIN;

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY
    REFERENCES auth.users(id) ON DELETE CASCADE,

  first_name TEXT NOT NULL DEFAULT ''
    CHECK (char_length(first_name) <= 100),

  last_name TEXT NOT NULL DEFAULT ''
    CHECK (char_length(last_name) <= 100),

  phone TEXT
    CHECK (char_length(phone) <= 30),

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Satir duzeyinde guvenlik
ALTER TABLE public.profiles
ENABLE ROW LEVEL SECURITY;

-- Varsayilan erisim izinlerini kaldir
REVOKE ALL ON public.profiles
FROM PUBLIC, anon, authenticated;

-- Uyelerin izin verilen alanlara erisimi
GRANT SELECT ON public.profiles
TO authenticated;

GRANT UPDATE (first_name, last_name, phone)
ON public.profiles TO authenticated;

-- Musteri yalnizca kendi profilini gorebilir
CREATE POLICY "profiles_select_own"
ON public.profiles
FOR SELECT
TO authenticated
USING ((SELECT auth.uid()) = id);

-- Musteri yalnizca kendi profilini guncelleyebilir
CREATE POLICY "profiles_update_own"
ON public.profiles
FOR UPDATE
TO authenticated
USING ((SELECT auth.uid()) = id)
WITH CHECK ((SELECT auth.uid()) = id);

-- Guncelleme tarihini otomatik ayarla
CREATE FUNCTION public.set_profile_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.set_profile_updated_at();

-- Yeni uyelikte otomatik profil olustur
CREATE FUNCTION public.handle_new_rosvena_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    first_name,
    last_name
  )
  VALUES (
    NEW.id,
    left(COALESCE(NEW.raw_user_meta_data ->> 'first_name', ''), 100),
    left(COALESCE(NEW.raw_user_meta_data ->> 'last_name', ''), 100)
  );

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_rosvena_user()
FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_rosvena_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_rosvena_user();

COMMIT;
