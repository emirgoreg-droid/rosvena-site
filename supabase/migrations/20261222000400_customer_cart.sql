BEGIN;
-- Tek stok kaynağı. Sepet stok ayırmaz.
ALTER TABLE public.product_variants
  ADD CONSTRAINT variant_parent UNIQUE (product_id,id),
  ADD COLUMN reserved integer NOT NULL DEFAULT 0 CHECK (reserved BETWEEN 0 AND stock),
  DROP COLUMN in_stock;
ALTER TABLE public.product_variants ADD COLUMN in_stock boolean GENERATED ALWAYS AS (stock > reserved) STORED;
GRANT SELECT (in_stock) ON public.product_variants TO anon,authenticated;

CREATE TABLE public.cart_items (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id uuid NOT NULL,
  variant_id uuid NOT NULL,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 999),
  seen_price integer NOT NULL CHECK (seen_price > 0),
  PRIMARY KEY (user_id,variant_id),
  FOREIGN KEY (product_id,variant_id) REFERENCES public.product_variants(product_id,id)
);
CREATE INDEX cart_by_variant ON public.cart_items(product_id,variant_id);
CREATE TABLE private.cart_requests (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  request_id uuid NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id,request_id)
);
ALTER TABLE private.cart_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cart_items,private.cart_requests FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.cart_items TO authenticated;
CREATE POLICY cart_owner ON public.cart_items FOR SELECT TO authenticated USING (user_id=(SELECT auth.uid()));

-- Definer işlevleri RLS'yi aşabildiği için yayın koşulları burada açıkça uygulanır.
CREATE VIEW private.purchasable AS
SELECT v.id, v.product_id, v.sku, v.color, v.size_label,
  v.stock-v.reserved AS available, coalesce(v.discount_kurus,v.price_kurus) AS price,
  p.name,p.slug,p.sale_enabled,
  (SELECT image_path FROM public.product_images i WHERE i.product_id=p.id AND image_path LIKE '/images/%'
    ORDER BY is_cover DESC,sort_order,image_path LIMIT 1) AS image
FROM public.product_variants v JOIN public.products p ON p.id=v.product_id
JOIN public.categories c ON c.slug=p.category_slug AND c.active
WHERE p.status='published' AND v.active AND (p.subcategory_slug IS NULL OR EXISTS (
  SELECT 1 FROM public.subcategories s WHERE s.category_slug=p.category_slug AND s.slug=p.subcategory_slug AND s.active
));
REVOKE ALL ON private.purchasable FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.cart_quote(p_lines jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF jsonb_typeof(p_lines) IS DISTINCT FROM 'array' OR jsonb_array_length(p_lines)>100 THEN
    RAISE EXCEPTION 'Invalid cart';
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object('variantId',r.id,'quantity',r.qty,
      'name',v.name,'sku',v.sku,'slug',v.slug,'image',v.image,'color',v.color,'size',v.size_label,
      'price',v.price,'valid',coalesce(v.sale_enabled AND v.available>=r.qty,false),
      'more',coalesce(v.sale_enabled AND v.available>r.qty,false)) ORDER BY r.pos)
    FROM (SELECT (e->>'variantId')::uuid id,(e->>'quantity')::integer qty,pos
      FROM jsonb_array_elements(p_lines) WITH ORDINALITY t(e,pos)) r
    LEFT JOIN private.purchasable v ON v.id=r.id WHERE r.qty BETWEEN 1 AND 999
  ),'[]'::jsonb);
END;
$$;

CREATE FUNCTION public.change_cart(p_request uuid,p_action text,p_variant uuid,p_delta integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  uid uuid := auth.uid();
  body jsonb := jsonb_build_array(p_action,p_variant,p_delta);
  old_body jsonb;
  n integer;
  item record;
BEGIN
  PERFORM 1 FROM public.profiles WHERE id=uid FOR UPDATE;
  IF NOT FOUND OR p_request IS NULL THEN RETURN false; END IF;
  SELECT payload INTO old_body FROM private.cart_requests WHERE user_id=uid AND request_id=p_request;
  IF FOUND THEN RETURN old_body=body; END IF;
  IF p_action='clear' THEN
    DELETE FROM public.cart_items WHERE user_id=uid;
  ELSIF p_action='remove' AND p_variant IS NOT NULL THEN
    DELETE FROM public.cart_items WHERE user_id=uid AND variant_id=p_variant;
  ELSIF p_action='delta' AND p_delta BETWEEN -999 AND 999 AND p_delta<>0 THEN
    SELECT quantity INTO n FROM public.cart_items WHERE user_id=uid AND variant_id=p_variant;
    IF n IS NULL AND (SELECT count(*) FROM public.cart_items WHERE user_id=uid)>=100 THEN RETURN false; END IF;
    n := coalesce(n,0)+p_delta;
    IF n NOT BETWEEN 1 AND 999 THEN RETURN false; END IF;
    IF p_delta<0 THEN
      UPDATE public.cart_items SET quantity=n WHERE user_id=uid AND variant_id=p_variant;
    ELSE
      SELECT * INTO item FROM private.purchasable WHERE id=p_variant AND sale_enabled AND available>=n;
      IF NOT FOUND THEN RETURN false; END IF;
      INSERT INTO public.cart_items(user_id,product_id,variant_id,quantity,seen_price)
        VALUES(uid,item.product_id,p_variant,n,item.price)
        ON CONFLICT(user_id,variant_id) DO UPDATE SET quantity=excluded.quantity;
    END IF;
  ELSE RETURN false;
  END IF;
  INSERT INTO private.cart_requests(user_id,request_id,payload) VALUES(uid,p_request,body);
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.cart_quote(jsonb),public.change_cart(uuid,text,uuid,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.cart_quote(jsonb) TO anon,authenticated;
GRANT EXECUTE ON FUNCTION public.change_cart(uuid,text,uuid,integer) TO authenticated;
COMMIT;
