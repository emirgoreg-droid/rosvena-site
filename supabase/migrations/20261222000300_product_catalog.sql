BEGIN;

CREATE TABLE public.categories (
  slug text PRIMARY KEY CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND slug <> 'yeni-urunler'),
  name text NOT NULL UNIQUE CHECK (btrim(name) <> ''),
  description text NOT NULL DEFAULT '',
  image_path text CHECK (image_path ~ '^/images/([A-Za-z0-9_-]+/)*[A-Za-z0-9_-]+[.](png|jpg|jpeg|webp|avif)$'),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  active boolean NOT NULL DEFAULT false
);

CREATE TABLE public.subcategories (
  category_slug text NOT NULL REFERENCES public.categories(slug) ON DELETE RESTRICT,
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text NOT NULL CHECK (btrim(name) <> ''),
  description text NOT NULL DEFAULT '',
  image_path text CHECK (image_path ~ '^/images/([A-Za-z0-9_-]+/)*[A-Za-z0-9_-]+[.](png|jpg|jpeg|webp|avif)$'),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  active boolean NOT NULL DEFAULT false,
  PRIMARY KEY (category_slug, slug),
  UNIQUE (category_slug, name)
);

-- Mevcut site taksonomisi. Ürün veya ticari veri eklenmez.
INSERT INTO public.categories (slug,name,description,image_path,sort_order,active) VALUES
  ('banyo', 'Banyo', 'Banyonuzda düzeni ve şıklığı bir araya getiren pratik çözümler.', '/images/category-banyo.png', 0, true),
  ('mutfak', 'Mutfak', 'Mutfağınıza işlevsellik ve estetik kazandıran detaylar.', '/images/category-mutfak.png', 1, true),
  ('duzenleyiciler', 'Düzenleyiciler', 'Her eşya için daha düzenli ve ferah yaşam alanları.', '/images/category-duzenleyiciler.png', 2, true),
  ('ev-yasam', 'Ev & Yaşam', 'Yaşam alanlarınıza sıcaklık ve sadelik katan dokunuşlar.', '/images/category-ev-yasam.png', 3, true),
  ('kisisel-bakim', 'Kişisel Bakım', 'Günlük bakım rutininizi güzelleştiren düzenli çözümler.', '/images/category-kisisel-bakim.png', 4, true);
INSERT INTO public.subcategories (category_slug,slug,name,sort_order,active) VALUES
  ('banyo', 'dus-raflari', 'Duş Rafları', 0, true),
  ('banyo', 'havluluklar', 'Havluluklar', 1, true),
  ('banyo', 'banyo-duzenleyicileri', 'Banyo Düzenleyicileri', 2, true),
  ('banyo', 'sabunluklar', 'Sabunluklar', 3, true),
  ('banyo', 'banyo-aksesuarlari', 'Banyo Aksesuarları', 4, true),
  ('mutfak', 'mutfak-raflari', 'Mutfak Rafları', 0, true),
  ('mutfak', 'mutfak-duzenleyicileri', 'Mutfak Düzenleyicileri', 1, true),
  ('mutfak', 'baharatliklar', 'Baharatlıklar', 2, true),
  ('mutfak', 'yardimci-mutfak-gerecleri', 'Yardımcı Mutfak Gereçleri', 3, true),
  ('mutfak', 'mutfak-aksesuarlari', 'Mutfak Aksesuarları', 4, true),
  ('duzenleyiciler', 'cekmece-duzenleyicileri', 'Çekmece Düzenleyicileri', 0, true),
  ('duzenleyiciler', 'dolap-duzenleyicileri', 'Dolap Düzenleyicileri', 1, true),
  ('duzenleyiciler', 'saklama-kutulari', 'Saklama Kutuları', 2, true),
  ('duzenleyiciler', 'cok-amacli-duzenleyiciler', 'Çok Amaçlı Düzenleyiciler', 3, true),
  ('duzenleyiciler', 'askilar-ve-raflar', 'Askılar ve Raflar', 4, true),
  ('ev-yasam', 'ev-aksesuarlari', 'Ev Aksesuarları', 0, true),
  ('ev-yasam', 'dekoratif-urunler', 'Dekoratif Ürünler', 1, true),
  ('ev-yasam', 'ev-duzenleyicileri', 'Ev Düzenleyicileri', 2, true),
  ('ev-yasam', 'yasam-alani-aksesuarlari', 'Yaşam Alanı Aksesuarları', 3, true),
  ('kisisel-bakim', 'bakim-aksesuarlari', 'Bakım Aksesuarları', 0, true),
  ('kisisel-bakim', 'makyaj-duzenleyicileri', 'Makyaj Düzenleyicileri', 1, true),
  ('kisisel-bakim', 'kisisel-bakim-duzenleyicileri', 'Kişisel Bakım Düzenleyicileri', 2, true),
  ('kisisel-bakim', 'seyahat-aksesuarlari', 'Seyahat Aksesuarları', 3, true);

CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND slug NOT LIKE 'demo-%'),
  name text NOT NULL CHECK (btrim(name) <> ''),
  brand text NOT NULL CHECK (btrim(brand) <> ''),
  short_description text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  category_slug text NOT NULL REFERENCES public.categories(slug) ON DELETE RESTRICT,
  subcategory_slug text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  sale_enabled boolean NOT NULL DEFAULT false,
  is_new boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (category_slug,subcategory_slug) REFERENCES public.subcategories(category_slug,slug)
);
CREATE INDEX products_catalog ON public.products (category_slug,subcategory_slug,created_at DESC);
CREATE INDEX products_published ON public.products (created_at DESC,id) WHERE status = 'published';

-- Tek seçenekli ürünün de bir varyantı vardır. SKU ve stok birimi varyanttır.
CREATE TABLE public.product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  sku text NOT NULL UNIQUE CHECK (sku ~ '^[A-Z0-9][A-Z0-9._/-]{0,79}$'),
  color text NOT NULL DEFAULT '' CHECK (color = btrim(color)),
  size_label text NOT NULL DEFAULT '' CHECK (size_label = btrim(size_label)),
  currency text NOT NULL DEFAULT 'TRY' CHECK (currency = 'TRY'),
  price_kurus integer NOT NULL CHECK (price_kurus > 0),
  discount_kurus integer CHECK (discount_kurus > 0 AND discount_kurus < price_kurus),
  stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
  in_stock boolean GENERATED ALWAYS AS (stock > 0) STORED,
  active boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, color, size_label)
);
CREATE INDEX variants_active ON public.product_variants (product_id,sort_order) WHERE active;

CREATE SCHEMA IF NOT EXISTS private;
CREATE TABLE private.variant_procurement (
  variant_id uuid PRIMARY KEY REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  cost_kurus integer CHECK (cost_kurus >= 0),
  supplier_reference text,
  reorder_threshold integer CHECK (reorder_threshold >= 0),
  inventory_notes text
);
ALTER TABLE private.variant_procurement ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.variant_procurement FROM PUBLIC, anon, authenticated;

CREATE TABLE public.product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  -- Yalnız yerel dosya veya ileride sabit bir bucket içinde çözümlenecek nesne anahtarı.
  image_path text NOT NULL CHECK (image_path ~ '^(/images/|products/)([A-Za-z0-9_-]+/)*[A-Za-z0-9_-]+[.](png|jpg|jpeg|webp|avif)$'),
  alt_text text NOT NULL CHECK (char_length(btrim(alt_text)) BETWEEN 1 AND 300),
  is_cover boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  UNIQUE (product_id, image_path)
);
CREATE UNIQUE INDEX product_one_cover ON public.product_images(product_id) WHERE is_cover;

CREATE FUNCTION private.touch_catalog_row() RETURNS trigger LANGUAGE plpgsql
SET search_path = '' AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN RAISE EXCEPTION 'Immutable catalog key'; END IF;
  NEW.created_at := OLD.created_at;
  NEW.updated_at := clock_timestamp();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.touch_catalog_row() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER products_touch BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION private.touch_catalog_row();
CREATE TRIGGER variants_touch BEFORE UPDATE ON public.product_variants
  FOR EACH ROW EXECUTE FUNCTION private.touch_catalog_row();

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subcategories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.categories,public.subcategories,public.products,public.product_variants,public.product_images
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.categories,public.subcategories,public.products,public.product_images TO anon,authenticated;
GRANT SELECT (id,product_id,sku,color,size_label,currency,price_kurus,discount_kurus,in_stock,active,sort_order)
  ON public.product_variants TO anon,authenticated;

CREATE POLICY catalog_categories ON public.categories FOR SELECT TO anon,authenticated USING (active);
CREATE POLICY catalog_subcategories ON public.subcategories FOR SELECT TO anon,authenticated
  USING (active AND EXISTS (SELECT 1 FROM public.categories c WHERE c.slug = subcategories.category_slug));
CREATE POLICY catalog_products ON public.products FOR SELECT TO anon,authenticated
  USING (status='published'
    AND EXISTS (SELECT 1 FROM public.categories c WHERE c.slug = products.category_slug)
    AND (subcategory_slug IS NULL OR EXISTS (SELECT 1 FROM public.subcategories s
      WHERE s.category_slug=products.category_slug AND s.slug=products.subcategory_slug)));
CREATE POLICY catalog_variants ON public.product_variants FOR SELECT TO anon,authenticated
  USING (active AND EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_variants.product_id));
CREATE POLICY catalog_images ON public.product_images FOR SELECT TO anon,authenticated
  USING (EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_images.product_id));

-- Eski eşleşmeyen satır varsa işlem bütünüyle geri alınır. Otomatik silme yok.
ALTER TABLE public.customer_favorites
  ADD COLUMN product_ref uuid GENERATED ALWAYS AS (
    CASE WHEN catalog='development' AND product_id IN ('demo-1','demo-2','demo-3','demo-4')
      THEN NULL ELSE product_id::uuid END
  ) STORED,
  ADD CONSTRAINT favorite_product_fk FOREIGN KEY (product_ref) REFERENCES public.products(id) ON DELETE RESTRICT,
  ADD CONSTRAINT canonical_product_key CHECK (product_ref IS NULL OR product_id = product_ref::text);
CREATE INDEX favorites_product_ref ON public.customer_favorites(product_ref);

DROP POLICY favorites_add ON public.customer_favorites;
DROP POLICY favorites_read ON public.customer_favorites;
CREATE POLICY favorites_add ON public.customer_favorites FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND (product_ref IS NULL OR EXISTS (
    SELECT 1 FROM public.product_variants v WHERE v.product_id = customer_favorites.product_ref)));
CREATE POLICY favorites_read ON public.customer_favorites FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) AND (product_ref IS NULL OR EXISTS (
    SELECT 1 FROM public.product_variants v WHERE v.product_id = customer_favorites.product_ref)));
COMMIT;
