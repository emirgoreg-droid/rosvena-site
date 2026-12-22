BEGIN;

-- product_id mevcut Product.id değeridir. Ürün tablosu geldiğinde
-- aynı kalıcı anahtara FK eklemeden önce eşleşmeyen kayıtları inceleyin.
CREATE TABLE public.customer_favorites (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  catalog text NOT NULL CHECK (catalog IN ('development', 'production')),
  product_id text NOT NULL CHECK (product_id ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, catalog, product_id)
);

ALTER TABLE public.customer_favorites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.customer_favorites FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.customer_favorites TO authenticated;
GRANT INSERT (user_id, catalog, product_id) ON public.customer_favorites TO authenticated;

CREATE POLICY favorites_read ON public.customer_favorites FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY favorites_add ON public.customer_favorites FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY favorites_remove ON public.customer_favorites FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

COMMIT;
