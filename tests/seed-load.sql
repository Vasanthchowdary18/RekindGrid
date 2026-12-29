INSERT INTO device(id,model_id,ram_gb,ssd_gb,health,grade,price_paise)
SELECT 100000+n,d.model_id,d.ram_gb,d.ssd_gb,d.health,d.grade,d.price_paise
FROM generate_series(1,9976) AS n JOIN device d ON d.id=101+(n%24)
WHERE current_database()='rg_test';
ANALYZE device;
SELECT count(*) FROM device;
