-- Assign consecutive pairs so the alternating demo grades stay together.
UPDATE device d SET shop_id=1+mod(d.id/2,10)
FROM shop s WHERE d.shop_id=s.id AND s.owner_id IS NULL AND d.active_order_id IS NULL
  AND (d.id BETWEEN 101 AND 124 OR d.id BETWEEN 2000000 AND 2006933);
