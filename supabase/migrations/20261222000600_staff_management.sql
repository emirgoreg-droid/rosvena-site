BEGIN;
CREATE TABLE private.staff_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  permissions text[] NOT NULL CHECK (permissions <@ ARRAY['products','stock','cost','orders']::text[]
    AND cardinality(permissions)>0 AND array_position(permissions,NULL) IS NULL)
);
CREATE TABLE private.staff_members (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES private.staff_roles(id),
  enabled boolean NOT NULL DEFAULT false
);
CREATE TABLE private.staff_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor uuid NOT NULL,
  action text NOT NULL,
  target uuid NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  changes jsonb NOT NULL
);
CREATE TABLE private.stock_movements (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  variant_id uuid NOT NULL REFERENCES public.product_variants(id),
  delta integer NOT NULL CHECK(delta<>0),
  resulting_stock integer NOT NULL CHECK(resulting_stock>=0),
  reason text NOT NULL CHECK(char_length(btrim(reason)) BETWEEN 3 AND 300),
  actor uuid NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX movement_variant ON private.stock_movements(variant_id,recorded_at DESC);
ALTER TABLE private.staff_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.staff_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.staff_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.stock_movements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.staff_roles,private.staff_members,private.stock_movements,private.staff_audit
  FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.staff_permissions() RETURNS text[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT coalesce((SELECT r.permissions FROM private.staff_members m
    JOIN private.staff_roles r ON r.id=m.role_id WHERE m.user_id=auth.uid() AND m.enabled),ARRAY[]::text[])
$$;

CREATE FUNCTION public.staff_read(p_area text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE rights text[] := public.staff_permissions();
BEGIN
  IF cardinality(rights)=0 THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF p_area='overview' THEN
    RETURN jsonb_strip_nulls(jsonb_build_object(
      'products',CASE WHEN 'products'=ANY(rights) THEN (SELECT count(*) FROM public.products) END,
      'empty',CASE WHEN 'stock'=ANY(rights) THEN (SELECT count(DISTINCT product_id) FROM private.purchasable
        WHERE product_id NOT IN (SELECT product_id FROM private.purchasable WHERE available>0)) END,
      'orders',CASE WHEN 'orders'=ANY(rights) THEN (SELECT count(*) FROM public.orders) END,
      'reserved',CASE WHEN 'orders'=ANY(rights) THEN (SELECT count(*) FROM public.orders WHERE order_status='reserved') END));
  ELSIF p_area='products' AND 'products'=ANY(rights) THEN
    RETURN jsonb_build_object(
      'categories',coalesce((SELECT jsonb_agg(jsonb_build_object('slug',c.slug,'name',c.name,'active',c.active,
        'children',coalesce((SELECT jsonb_agg(jsonb_build_object('slug',s.slug,'name',s.name,'active',s.active)
          ORDER BY s.sort_order) FROM public.subcategories s WHERE s.category_slug=c.slug),'[]')) ORDER BY c.sort_order)
        FROM public.categories c),'[]'),
      'products',coalesce((SELECT jsonb_agg(jsonb_build_object(
        'id',p.id,'slug',p.slug,'name',p.name,'brand',p.brand,'description',p.description,
        'short',p.short_description,'status',p.status,'sale',p.sale_enabled,'fresh',p.is_new,
        'category',p.category_slug,'sub',p.subcategory_slug,
        'variants',coalesce((SELECT jsonb_agg(jsonb_build_object('id',v.id,'sku',v.sku,'color',v.color,
          'size',v.size_label,'price',v.price_kurus,'discount',v.discount_kurus,'active',v.active) ORDER BY v.sku)
          FROM public.product_variants v WHERE v.product_id=p.id),'[]'),
        'images',coalesce((SELECT jsonb_agg(jsonb_build_object('id',i.id,'path',i.image_path,'alt',i.alt_text,
          'cover',i.is_cover,'position',i.sort_order) ORDER BY i.sort_order)
          FROM public.product_images i WHERE i.product_id=p.id),'[]')
        ) ORDER BY p.created_at DESC) FROM public.products p),'[]'));
  ELSIF p_area='stock' AND 'stock'=ANY(rights) THEN
    RETURN jsonb_build_object(
      'variants',coalesce((SELECT jsonb_agg(jsonb_build_object('id',v.id,'name',p.name,'sku',v.sku,
        'stock',v.stock,'reserved',v.reserved,'threshold',t.reorder_threshold) ORDER BY v.sku)
        FROM public.product_variants v JOIN public.products p ON p.id=v.product_id
        LEFT JOIN private.variant_procurement t ON t.variant_id=v.id),'[]'),
      'history',coalesce((SELECT jsonb_agg(x ORDER BY x.recorded_at DESC) FROM
        (SELECT v.sku,m.delta,m.resulting_stock,m.reason,m.recorded_at,m.actor FROM private.stock_movements m
        JOIN public.product_variants v ON v.id=m.variant_id ORDER BY m.id DESC LIMIT 100) x),'[]'));
  ELSIF p_area='orders' AND 'orders'=ANY(rights) THEN
    RETURN jsonb_build_object('orders',coalesce((SELECT jsonb_agg(x ORDER BY x.created_at DESC) FROM
      (SELECT order_number,order_status,payment_status,subtotal_kurus,created_at FROM public.orders
        ORDER BY created_at DESC LIMIT 100) x),'[]'));
  END IF;
  RAISE EXCEPTION 'Forbidden';
END;
$$;

CREATE FUNCTION public.staff_write(p_action text,p_data jsonb) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  actor_id uuid := auth.uid();
  rights text[];
  target_id uuid;
  parent_id uuid;
  movement integer;
  qty integer;
  before_row jsonb;
BEGIN
  SELECT r.permissions INTO rights FROM private.staff_members m JOIN private.staff_roles r ON m.role_id=r.id
    WHERE m.user_id=actor_id AND m.enabled FOR SHARE OF m,r;
  IF NOT FOUND THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF p_action='stock' AND 'stock'=ANY(rights) THEN
    target_id := (p_data->>'id')::uuid;
    movement := (p_data->>'delta')::integer;
    UPDATE public.product_variants SET stock=stock+movement
      WHERE id=target_id AND stock+movement>=reserved AND movement<>0
      RETURNING stock INTO qty;
    IF NOT FOUND THEN RETURN false; END IF;
    INSERT INTO private.stock_movements(variant_id,delta,resulting_stock,reason,actor)
      VALUES(target_id,movement,qty,p_data->>'reason',actor_id);
    before_row := jsonb_build_object('stock',qty-movement);
  ELSIF p_action='threshold' AND 'stock'=ANY(rights) THEN
    target_id := (p_data->>'id')::uuid;
    PERFORM 1 FROM public.product_variants WHERE id=target_id FOR UPDATE;
    IF NOT FOUND THEN RETURN false; END IF;
    SELECT jsonb_build_object('threshold',reorder_threshold) INTO before_row
      FROM private.variant_procurement WHERE variant_id=target_id;
    INSERT INTO private.variant_procurement(variant_id,reorder_threshold)
      VALUES(target_id,(p_data->>'threshold')::integer)
      ON CONFLICT(variant_id) DO UPDATE SET reorder_threshold=excluded.reorder_threshold;
  ELSIF p_action='product' AND 'products'=ANY(rights) THEN
    target_id := (p_data->>'id')::uuid;
    IF target_id IS NULL THEN
      INSERT INTO public.products(name,slug,brand,category_slug,subcategory_slug,short_description,description,
        status,sale_enabled,is_new)
        VALUES(p_data->>'name',p_data->>'slug',p_data->>'brand',p_data->>'category',p_data->>'sub',
          p_data->>'short',p_data->>'description',p_data->>'status',(p_data->>'sale')::boolean,
          (p_data->>'fresh')::boolean) RETURNING id INTO target_id;
    ELSE
      SELECT to_jsonb(p) INTO before_row FROM public.products p WHERE id=target_id FOR UPDATE;
      IF NOT FOUND THEN RETURN false; END IF;
      UPDATE public.products SET name=p_data->>'name',slug=p_data->>'slug',brand=p_data->>'brand',
        category_slug=p_data->>'category',subcategory_slug=p_data->>'sub',description=p_data->>'description',
        short_description=p_data->>'short',status=p_data->>'status',sale_enabled=(p_data->>'sale')::boolean,
        is_new=(p_data->>'fresh')::boolean WHERE id=target_id;
    END IF;
  ELSIF p_action IN ('variant','image') AND 'products'=ANY(rights) THEN
    parent_id := (p_data->>'parent')::uuid;
    PERFORM 1 FROM public.products WHERE id=parent_id FOR UPDATE;
    IF NOT FOUND THEN RETURN false; END IF;
    target_id := (p_data->>'id')::uuid;
    IF p_action='variant' THEN
      IF target_id IS NULL THEN
        INSERT INTO public.product_variants(product_id,sku,color,size_label,price_kurus,discount_kurus,active)
          VALUES(parent_id,p_data->>'sku',p_data->>'color',p_data->>'size',(p_data->>'price')::integer,
            (p_data->>'discount')::integer,(p_data->>'active')::boolean) RETURNING id INTO target_id;
      ELSE
        SELECT to_jsonb(v)-'stock'-'reserved' INTO before_row FROM public.product_variants v
          WHERE id=target_id AND product_id=parent_id FOR UPDATE;
        IF NOT FOUND THEN RETURN false; END IF;
        UPDATE public.product_variants SET sku=p_data->>'sku',color=p_data->>'color',size_label=p_data->>'size',
          price_kurus=(p_data->>'price')::integer,discount_kurus=(p_data->>'discount')::integer,
          active=(p_data->>'active')::boolean WHERE id=target_id AND product_id=parent_id;
      END IF;
    ELSE
      IF target_id IS NOT NULL THEN
        SELECT to_jsonb(i) INTO before_row FROM public.product_images i WHERE id=target_id AND product_id=parent_id;
        IF NOT FOUND THEN RETURN false; END IF;
      END IF;
      IF (p_data->>'cover')::boolean THEN
        UPDATE public.product_images SET is_cover=false WHERE product_id=parent_id AND is_cover;
      END IF;
      IF target_id IS NULL THEN
        INSERT INTO public.product_images(product_id,image_path,alt_text,sort_order,is_cover)
          VALUES(parent_id,p_data->>'path',p_data->>'alt',(p_data->>'position')::integer,
            (p_data->>'cover')::boolean) RETURNING id INTO target_id;
      ELSE
        UPDATE public.product_images SET image_path=p_data->>'path',alt_text=p_data->>'alt',
          sort_order=(p_data->>'position')::integer,is_cover=(p_data->>'cover')::boolean
          WHERE id=target_id AND product_id=parent_id;
      END IF;
    END IF;
  ELSE RAISE EXCEPTION 'Forbidden';
  END IF;
  INSERT INTO private.staff_audit(actor,action,target,changes)
    VALUES(actor_id,p_action,target_id,jsonb_build_object('previous',before_row,'input',p_data));
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.staff_permissions(),public.staff_read(text),public.staff_write(text,jsonb)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.staff_permissions(),public.staff_read(text),public.staff_write(text,jsonb) TO authenticated;
COMMIT;
