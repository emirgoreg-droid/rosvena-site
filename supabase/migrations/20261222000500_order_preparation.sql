BEGIN;
CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  request_id uuid NOT NULL,
  order_number text NOT NULL UNIQUE DEFAULT ('RV-' || upper(replace(gen_random_uuid()::text,'-',''))),
  order_status text NOT NULL DEFAULT 'reserved' CHECK (order_status IN ('reserved','cancelled','expired')),
  payment_status text NOT NULL DEFAULT 'not_started' CHECK (payment_status='not_started'),
  currency text NOT NULL DEFAULT 'TRY' CHECK (currency='TRY'),
  subtotal_kurus bigint NOT NULL CHECK (subtotal_kurus BETWEEN 1 AND 9007199254740991),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL CHECK (expires_at>created_at),
  UNIQUE(user_id,request_id)
);
CREATE INDEX orders_customer ON public.orders(user_id,created_at DESC);
CREATE INDEX orders_expiration ON public.orders(expires_at) WHERE order_status='reserved';
CREATE TABLE public.order_items (
  order_id uuid NOT NULL REFERENCES public.orders(id),
  product_id uuid NOT NULL,
  variant_id uuid NOT NULL,
  product_name text NOT NULL,
  sku text NOT NULL,
  color text NOT NULL,
  size_label text NOT NULL,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 999),
  unit_kurus integer NOT NULL CHECK (unit_kurus>0),
  total_kurus bigint GENERATED ALWAYS AS (quantity::bigint*unit_kurus) STORED,
  PRIMARY KEY(order_id,variant_id),
  FOREIGN KEY(product_id,variant_id) REFERENCES public.product_variants(product_id,id) ON DELETE RESTRICT
);
CREATE INDEX order_items_variant ON public.order_items(product_id,variant_id);
CREATE TABLE public.order_addresses (
  order_id uuid PRIMARY KEY REFERENCES public.orders(id),
  source_id uuid NOT NULL,
  recipient text NOT NULL, phone text NOT NULL, city text NOT NULL,
  district text NOT NULL, neighborhood text NOT NULL, street text NOT NULL, postal_code text NOT NULL,
  contact_email text NOT NULL, contact_phone text NOT NULL
);
CREATE TABLE public.order_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES public.orders(id),
  order_status text NOT NULL,
  payment_status text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX history_order ON public.order_history(order_id,recorded_at);
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.orders,public.order_items,public.order_addresses,public.order_history
  FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.orders,public.order_items,public.order_addresses,public.order_history TO authenticated;
CREATE POLICY own_orders ON public.orders FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()));
CREATE POLICY own_order_items ON public.order_items FOR SELECT TO authenticated
  USING(EXISTS(SELECT 1 FROM public.orders o WHERE o.id=order_items.order_id AND o.user_id=(SELECT auth.uid())));
CREATE POLICY own_order_addresses ON public.order_addresses FOR SELECT TO authenticated
  USING(EXISTS(SELECT 1 FROM public.orders o WHERE o.id=order_addresses.order_id AND o.user_id=(SELECT auth.uid())));
CREATE POLICY own_order_history ON public.order_history FOR SELECT TO authenticated
  USING(EXISTS(SELECT 1 FROM public.orders o WHERE o.id=order_history.order_id AND o.user_id=(SELECT auth.uid())));

CREATE FUNCTION private.immutable_snapshot() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  RAISE EXCEPTION 'Immutable snapshot';
END;
$$;
CREATE TRIGGER immutable_items BEFORE UPDATE OR DELETE ON public.order_items
  FOR EACH ROW EXECUTE FUNCTION private.immutable_snapshot();
CREATE TRIGGER immutable_addresses BEFORE UPDATE OR DELETE ON public.order_addresses
  FOR EACH ROW EXECUTE FUNCTION private.immutable_snapshot();
CREATE TRIGGER immutable_history BEFORE UPDATE OR DELETE ON public.order_history
  FOR EACH ROW EXECUTE FUNCTION private.immutable_snapshot();

-- Terminal duruma geçen siparişin kalemleri rezervasyon dökümüdür.
CREATE FUNCTION private.order_transition() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE item record;
BEGIN
  IF TG_OP='UPDATE' THEN
    IF OLD.order_status<>'reserved' OR NEW.order_status NOT IN ('cancelled','expired')
       OR (NEW.order_status='expired' AND OLD.expires_at>clock_timestamp())
       OR (to_jsonb(OLD)-'order_status') IS DISTINCT FROM (to_jsonb(NEW)-'order_status') THEN
      RAISE EXCEPTION 'Invalid transition';
    END IF;
    FOR item IN SELECT variant_id,quantity FROM public.order_items WHERE order_id=OLD.id ORDER BY variant_id LOOP
      UPDATE public.product_variants SET reserved=reserved-item.quantity
        WHERE id=item.variant_id AND reserved>=item.quantity;
      IF NOT FOUND THEN RAISE EXCEPTION 'Reservation mismatch'; END IF;
    END LOOP;
  ELSIF NEW.order_status<>'reserved' THEN RAISE EXCEPTION 'Invalid initial status';
  END IF;
  INSERT INTO public.order_history(order_id,order_status,payment_status)
    VALUES(NEW.id,NEW.order_status,NEW.payment_status);
  RETURN NEW;
END;
$$;
CREATE TRIGGER order_transition AFTER INSERT OR UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION private.order_transition();

-- Kapalı altyapı. Süre güvenilen sunucu yapılandırmasından verilmelidir.
-- İstemciye, API rollerine veya zamanlayıcıya çalıştırma izni verilmez.
CREATE FUNCTION private.prepare_order(p_request uuid,p_address uuid,p_ttl interval)
RETURNS uuid LANGUAGE plpgsql SET search_path='' AS $$
DECLARE
  customer uuid := auth.uid();
  result uuid;
  amount bigint;
  expected integer;
  locked_count integer;
  delivery public.customer_addresses%ROWTYPE;
  contact text;
  mobile text;
BEGIN
  IF p_request IS NULL OR p_ttl IS NULL OR p_ttl<=interval '0 seconds' OR NOT isfinite(p_ttl) THEN
    RAISE EXCEPTION 'Invalid request';
  END IF;
  SELECT phone INTO mobile FROM public.profiles WHERE id=customer FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  SELECT id INTO result FROM public.orders WHERE user_id=customer AND request_id=p_request;
  IF FOUND THEN
    IF NOT EXISTS(SELECT 1 FROM public.order_addresses WHERE order_id=result AND source_id=p_address)
      THEN RAISE EXCEPTION 'Request mismatch'; END IF;
    RETURN result;
  END IF;
  SELECT * INTO delivery FROM public.customer_addresses WHERE user_id=customer AND id=p_address FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid address'; END IF;
  SELECT email INTO contact FROM auth.users WHERE id=customer;

  SELECT count(*) INTO expected FROM public.cart_items WHERE user_id=customer;
  IF expected=0 THEN RAISE EXCEPTION 'Empty cart'; END IF;
  -- Tüm siparişlerde aynı kilit sırası, fiyat ve yayın bilgisi aynı işlem boyunca sabit.
  PERFORM 1 FROM public.cart_items c JOIN public.product_variants v ON v.id=c.variant_id
    JOIN public.products p ON p.id=v.product_id JOIN public.categories g ON g.slug=p.category_slug
    WHERE c.user_id=customer ORDER BY v.id FOR UPDATE OF v FOR SHARE OF p,g;
  PERFORM 1 FROM public.subcategories s JOIN public.products p ON p.category_slug=s.category_slug AND p.subcategory_slug=s.slug
    JOIN public.cart_items c ON c.product_id=p.id WHERE c.user_id=customer FOR SHARE OF s;

  SELECT sum(c.quantity::bigint*v.price) INTO amount
    FROM public.cart_items c JOIN private.purchasable v ON v.id=c.variant_id
    WHERE c.user_id=customer AND v.sale_enabled AND v.available>=c.quantity
    HAVING count(*)=expected;
  IF amount IS NULL THEN RAISE EXCEPTION 'Cart unavailable'; END IF;
  INSERT INTO public.orders(user_id,request_id,subtotal_kurus,expires_at)
    VALUES(customer,p_request,amount,clock_timestamp()+p_ttl) RETURNING id INTO result;
  INSERT INTO public.order_addresses(order_id,source_id,recipient,phone,city,district,neighborhood,street,postal_code,contact_email,contact_phone)
    VALUES(result,delivery.id,delivery.recipient,delivery.phone,delivery.city,delivery.district,
      delivery.neighborhood,delivery.street,delivery.postal_code,contact,mobile);
  INSERT INTO public.order_items(order_id,product_id,variant_id,product_name,sku,color,size_label,quantity,unit_kurus)
    SELECT result,v.product_id,v.id,v.name,v.sku,v.color,v.size_label,c.quantity,v.price
      FROM public.cart_items c JOIN private.purchasable v ON v.id=c.variant_id WHERE c.user_id=customer;
  UPDATE public.product_variants v SET reserved=v.reserved+i.quantity
    FROM public.order_items i WHERE i.order_id=result AND v.id=i.variant_id AND v.stock-v.reserved>=i.quantity;
  GET DIAGNOSTICS locked_count = ROW_COUNT;
  IF locked_count<>expected THEN
    RAISE EXCEPTION 'Incomplete order';
  END IF;
  DELETE FROM public.cart_items WHERE user_id=customer;
  RETURN result;
END;
$$;

CREATE FUNCTION private.release_order(p_order uuid,p_status text) RETURNS boolean
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  IF p_status NOT IN ('cancelled','expired') THEN RETURN false; END IF;
  UPDATE public.orders SET order_status=p_status WHERE id=p_order AND order_status='reserved'
    AND ((p_status='expired' AND expires_at<=clock_timestamp()) OR (p_status='cancelled' AND user_id=auth.uid()));
  RETURN FOUND;
END;
$$;
-- Yalnız ilerideki güvenilir zamanlayıcı için. Zamanlama kurulmaz.
CREATE FUNCTION private.expire_reservations() RETURNS integer
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE
  expired integer;
BEGIN
  WITH due AS (
    SELECT id FROM public.orders WHERE order_status='reserved' AND expires_at<=clock_timestamp()
      ORDER BY expires_at,id LIMIT 100 FOR UPDATE SKIP LOCKED
  )
  UPDATE public.orders o SET order_status='expired'
    FROM due WHERE o.id=due.id AND o.order_status='reserved';
  GET DIAGNOSTICS expired = ROW_COUNT;
  RETURN expired;
END;
$$;
REVOKE ALL ON FUNCTION private.expire_reservations() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION private.prepare_order(uuid,uuid,interval),private.release_order(uuid,text),
 private.immutable_snapshot(),private.order_transition() FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
