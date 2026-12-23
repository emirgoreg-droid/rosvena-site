BEGIN;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('rosvena-product-images','rosvena-product-images',false,5242880,
  ARRAY['image/jpeg','image/png','image/webp']);

CREATE POLICY rosvena_private_images ON storage.objects AS RESTRICTIVE
 FOR ALL TO anon,authenticated
 USING (bucket_id <> 'rosvena-product-images')
 WITH CHECK (bucket_id <> 'rosvena-product-images');

ALTER TABLE public.product_images ADD COLUMN storage_id uuid UNIQUE,
 ADD CONSTRAINT product_image_binding CHECK (
   (storage_id IS NULL AND image_path LIKE '/images/%') OR
   (storage_id IS NOT NULL AND image_path='products/'||product_id::text||'/'||id::text||'.webp')
 ) NOT VALID;
REVOKE INSERT,UPDATE,DELETE,TRUNCATE ON public.product_images FROM PUBLIC,anon,authenticated,service_role;

-- Preserve existing non-image commands. Only new local paths may use the old form.
ALTER FUNCTION public.staff_write(text,jsonb) SET SCHEMA private;
REVOKE ALL ON FUNCTION private.staff_write(text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.staff_write(p_action text,p_data jsonb) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE parent uuid;
BEGIN
  IF p_action='image' THEN
    IF NOT ('products'=ANY(public.staff_permissions())) OR p_data->>'id' IS NOT NULL
       OR (p_data->>'path' LIKE '/images/%') IS NOT TRUE THEN RETURN false; END IF;
    parent := (p_data->>'parent')::uuid;
    PERFORM 1 FROM public.products WHERE id=parent FOR UPDATE;
    IF NOT FOUND THEN RETURN false; END IF;
    IF NOT EXISTS(SELECT FROM public.product_images WHERE product_id=parent AND is_cover) THEN
      p_data := p_data || '{"cover":true}'::jsonb;
    END IF;
  END IF;
  RETURN private.staff_write(p_action,p_data);
END $$;
REVOKE ALL ON FUNCTION public.staff_write(text,jsonb) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.staff_write(text,jsonb) TO authenticated;

CREATE OR REPLACE VIEW private.purchasable AS
SELECT v.id, v.product_id, v.sku, v.color, v.size_label,
  v.stock-v.reserved AS available, coalesce(v.discount_kurus,v.price_kurus) AS price,
  p.name,p.slug,p.sale_enabled,
  (SELECT CASE WHEN storage_id IS NULL THEN image_path ELSE '/api/product-images/' || p.id::text || '?image=' || i.id::text END FROM public.product_images i WHERE i.product_id=p.id AND (storage_id IS NOT NULL OR image_path LIKE '/images/%')
    ORDER BY is_cover DESC,sort_order,image_path LIMIT 1) AS image
FROM public.product_variants v JOIN public.products p ON p.id=v.product_id
JOIN public.categories c ON c.slug=p.category_slug AND c.active
WHERE p.status='published' AND v.active AND (p.subcategory_slug IS NULL OR EXISTS (
  SELECT 1 FROM public.subcategories s WHERE s.category_slug=p.category_slug AND s.slug=p.subcategory_slug AND s.active
));

CREATE FUNCTION private.image_editor(editor uuid) RETURNS boolean
LANGUAGE sql SET search_path='' AS $$
 SELECT EXISTS(SELECT FROM private.staff_members m JOIN private.staff_roles r ON r.id=m.role_id
   WHERE m.user_id=editor AND m.enabled AND 'products'=ANY(r.permissions) FOR SHARE OF m,r)
$$;
REVOKE ALL ON FUNCTION private.image_editor(uuid) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.image_source(parent uuid,picture uuid,editor uuid) RETURNS text
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 SELECT i.image_path FROM public.product_images i
 JOIN storage.objects o ON o.id=i.storage_id AND o.name=i.image_path AND o.bucket_id='rosvena-product-images'
 WHERE i.product_id=parent AND i.id=picture AND
 CASE WHEN editor IS NULL THEN EXISTS(SELECT FROM private.purchasable v WHERE v.product_id=parent)
 ELSE private.image_editor(editor) END
$$;

CREATE FUNCTION public.image_members(parent uuid,editor uuid) RETURNS uuid[]
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 SELECT ARRAY(SELECT id FROM public.product_images WHERE product_id=parent)
 FROM public.products WHERE id=parent AND private.image_editor(editor)
$$;

CREATE FUNCTION public.save_images(parent uuid,editor uuid,items jsonb,object_id uuid,picture uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE previous jsonb; path text; total int; changed int;
BEGIN
  IF NOT private.image_editor(editor) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  PERFORM 1 FROM public.products WHERE id=parent FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  SELECT jsonb_agg(to_jsonb(i)),count(*) INTO previous,total FROM public.product_images i WHERE product_id=parent;
  IF picture IS NOT NULL AND object_id IS NOT NULL AND items IS NULL THEN
    path := 'products/'||parent::text||'/'||picture::text||'.webp';
    PERFORM 1 FROM storage.objects o WHERE o.id=object_id AND o.bucket_id='rosvena-product-images'
      AND o.name=path AND o.metadata->>'mimetype'='image/webp'
      AND (o.metadata->>'size')::bigint BETWEEN 1 AND 5242880 FOR SHARE;
    IF NOT FOUND THEN RETURN false; END IF;
    INSERT INTO public.product_images(id,product_id,image_path,storage_id,alt_text,is_cover,sort_order)
      SELECT picture,parent,path,object_id,p.name,
        NOT EXISTS(SELECT FROM public.product_images WHERE product_id=parent AND is_cover),
        coalesce((SELECT max(sort_order)+1 FROM public.product_images WHERE product_id=parent),0)
      FROM public.products p WHERE p.id=parent;
  ELSIF picture IS NULL AND object_id IS NULL AND jsonb_typeof(items)='array' THEN
    IF jsonb_array_length(items)<>total OR
       (SELECT count(DISTINCT (x->>'id')::uuid) FROM jsonb_array_elements(items) x)<>total OR
       (SELECT count(*) FROM jsonb_array_elements(items) x WHERE x->'cover'='true'::jsonb)<>1
       THEN RETURN false; END IF;
    UPDATE public.product_images SET is_cover=false WHERE product_id=parent AND is_cover;
    UPDATE public.product_images i SET sort_order=a.n-1,alt_text=a.x->>'alt',is_cover=(a.x->>'cover')::boolean
      FROM jsonb_array_elements(items) WITH ORDINALITY a(x,n)
      WHERE i.product_id=parent AND i.id=(a.x->>'id')::uuid;
    GET DIAGNOSTICS changed = ROW_COUNT;
    IF changed<>total THEN RAISE EXCEPTION 'Invalid gallery'; END IF;
  ELSE RETURN false;
  END IF;
  INSERT INTO private.staff_audit(actor,action,target,changes)
    VALUES(editor,'images',parent,jsonb_build_object('previous',previous,'items',items,'picture',picture,'object',object_id));
  RETURN true;
END $$;

REVOKE ALL ON FUNCTION public.image_source(uuid,uuid,uuid),public.image_members(uuid,uuid),
 public.save_images(uuid,uuid,jsonb,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.image_source(uuid,uuid,uuid),public.image_members(uuid,uuid),
 public.save_images(uuid,uuid,jsonb,uuid,uuid) TO service_role;
COMMIT;
