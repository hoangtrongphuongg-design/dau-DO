-- DẦU XSC v1.0.5 - cập nhật danh mục thiết bị. An toàn khi chạy lại.
-- Không thay đổi qr_token của bất kỳ thiết bị hiện hữu nào.

UPDATE fuel_consumers
SET name='Xe cẩu Grove RT760E - 55 tấn', updated_at=now()
WHERE code='GRV55' OR name='Xe cẩu Grove 55 tấn';

UPDATE fuel_consumers
SET name='Xe nâng vàng - Mỏ Tà Thiết', location='Mỏ Tà Thiết', updated_at=now()
WHERE code='FL-MINE' OR name='Xe nâng Mỏ';

INSERT INTO fuel_consumers (code,name,owner_unit_id,category,location,qr_token,requires_work_area,active)
SELECT 'CRANE-MITSU-54V-0341','Xe cẩu Mitsubishi 54V-0341',id,'vehicle','Nhà máy',encode(gen_random_bytes(24),'hex'),false,true
FROM units WHERE code='XSC'
ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name, owner_unit_id=EXCLUDED.owner_unit_id, category='vehicle', location=EXCLUDED.location, active=true, updated_at=now();

INSERT INTO fuel_consumers (code,name,owner_unit_id,category,location,qr_token,requires_work_area,active)
SELECT 'CRANE-HINO-93A-54383','Xe cẩu Hino 93A-54383',id,'vehicle','Nhà máy',encode(gen_random_bytes(24),'hex'),false,true
FROM units WHERE code='XSC'
ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name, owner_unit_id=EXCLUDED.owner_unit_id, category='vehicle', location=EXCLUDED.location, active=true, updated_at=now();
