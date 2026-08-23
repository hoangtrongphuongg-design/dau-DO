-- DẦU XSC V1 - Khởi tạo Neon (không chứa mật khẩu Admin dạng rõ)
-- Chạy toàn bộ file này 1 lần trong Neon SQL Editor trước khi deploy/đăng nhập.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(20) NOT NULL UNIQUE,
  name text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS admin_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username varchar(80) NOT NULL UNIQUE,
  password_hash text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_no varchar(20) NOT NULL UNIQUE,
  full_name text NOT NULL,
  unit_id uuid NOT NULL REFERENCES units(id),
  job_title text,
  pin_hash text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fuel_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(50) NOT NULL UNIQUE,
  name text NOT NULL,
  owner_unit_id uuid REFERENCES units(id),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fuel_consumers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(50) NOT NULL UNIQUE,
  name text NOT NULL,
  owner_unit_id uuid NOT NULL REFERENCES units(id),
  category varchar(20) NOT NULL CHECK (category IN ('vehicle', 'purpose')),
  location text,
  qr_token text NOT NULL UNIQUE,
  requires_work_area boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS unit_authorizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id),
  unit_id uuid NOT NULL REFERENCES units(id),
  valid_from timestamptz NOT NULL,
  valid_to timestamptz NOT NULL,
  note text,
  created_by uuid REFERENCES admin_users(id),
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (valid_to > valid_from)
);

CREATE TABLE IF NOT EXISTS fuel_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE,
  source_id uuid NOT NULL REFERENCES fuel_sources(id),
  consumer_id uuid NOT NULL REFERENCES fuel_consumers(id),
  receiver_employee_id uuid NOT NULL REFERENCES employees(id),
  receiver_home_unit_id uuid NOT NULL REFERENCES units(id),
  consumer_owner_unit_id uuid NOT NULL REFERENCES units(id),
  liters numeric(12,2) NOT NULL CHECK (liters > 0),
  work_area text,
  note text,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fuel_transaction_adjustments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id uuid NOT NULL REFERENCES fuel_transactions(id),
  action varchar(20) NOT NULL CHECK (action IN ('correct', 'void')),
  corrected_liters numeric(12,2),
  reason text NOT NULL,
  created_by uuid NOT NULL REFERENCES admin_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (action = 'correct' AND corrected_liters IS NOT NULL AND corrected_liters > 0)
    OR (action = 'void' AND corrected_liters IS NULL)
  )
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id bigserial PRIMARY KEY,
  actor_type varchar(20) NOT NULL,
  actor_id text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS security_failures (
  id bigserial PRIMARY KEY,
  purpose varchar(50) NOT NULL,
  key_hash char(64) NOT NULL,
  failed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_employees_unit ON employees(unit_id);
CREATE INDEX IF NOT EXISTS idx_authorizations_lookup ON unit_authorizations(employee_id, unit_id, valid_from, valid_to);
CREATE INDEX IF NOT EXISTS idx_transactions_occurred ON fuel_transactions(occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_consumer ON fuel_transactions(consumer_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_employee ON fuel_transactions(receiver_employee_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_failures_lookup ON security_failures(purpose, key_hash, failed_at DESC);


-- Đơn vị/phòng ban Nhà máy
INSERT INTO units (code, name) VALUES ('BGĐ', 'Ban Giám đốc') ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name;
INSERT INTO units (code, name) VALUES ('PTH', 'Phòng Tổng hợp') ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name;
INSERT INTO units (code, name) VALUES ('PKT', 'Phòng Kế toán') ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name;
INSERT INTO units (code, name) VALUES ('PHC', 'Phòng Hậu cần') ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name;
INSERT INTO units (code, name) VALUES ('KTH', 'Phòng Kỹ thuật') ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name;
INSERT INTO units (code, name) VALUES ('PAM', 'Phòng An toàn Môi trường') ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name;
INSERT INTO units (code, name) VALUES ('PTN', 'Phòng Thí nghiệm') ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name;
INSERT INTO units (code, name) VALUES ('XKT', 'Xưởng Khai thác') ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name;
INSERT INTO units (code, name) VALUES ('XNL', 'Xưởng Nguyên liệu') ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name;
INSERT INTO units (code, name) VALUES ('XCL', 'Xưởng Clinker') ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name;
INSERT INTO units (code, name) VALUES ('XXM', 'Xưởng Xi măng') ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name;
INSERT INTO units (code, name) VALUES ('XSC', 'Xưởng Sửa chữa') ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name;

-- CBCNV + PIN đã hash bcrypt; chạy lại không ghi đè PIN đã đổi trên web.
WITH seed(employee_no, full_name, unit_code, job_title, pin_hash) AS (
  VALUES
    ('19033', 'Vũ Hoàng Anh', 'PTH', 'NV lái xe văn phòng', '$2b$08$GSXeT35x3S3G6R5b0hDs2uIwFTBI4L2lWXkYlh3FrIO86HATSV06K'),
    ('13007', 'Nguyễn Huỳnh Ngọc Dương', 'PTH', 'NV lái xe văn phòng', '$2b$08$nBqzEpIg40swv9QlyNfQeuGF1woi4IWISWyQ2mNZcdVP8vL4c1dbq'),
    ('15039', 'Đặng Cao Nguyên', 'PTH', 'NV lái xe văn phòng', '$2b$08$vMTwPlYG85wm5H9uJUXaBeJq3q9n4.MfAPhBbLoqEiVUAbONqBaqi'),
    ('06136', 'Đặng Ngọc Quang', 'PTH', 'NV lái xe văn phòng', '$2b$08$vwp05x7.B4YyHnza2LqpcOGlgYXoLDKM0f.ap8bvxyKTzadkc226q'),
    ('90025', 'Huỳnh Văn Tâm', 'PTH', 'NV lái xe văn phòng', '$2b$08$dSdjxBzlyZXw7vf2J0hwSOr6tFY9zOHDU6/kzdUesZgeivwA3HMpS'),
    ('18041', 'Phạm Tuấn Vương', 'PTH', 'NV lái xe văn phòng', '$2b$08$pjuKLsW8ciqsLInkjcQ7dO15p.g8iu5g0FrERRchQ1AAv8vWGxFzC'),
    ('06065', 'Hồ Anh Tuấn', 'PAM', 'NV lái xe vệ sinh môi trường', '$2b$08$ThECMM2zbGAry0wx1TLN6uoS57ZohoZGjewRzDGYhiF/YzHj5vt/W'),
    ('95103', 'Trần Thái Dương', 'XKT', 'Nhân viên lái xe', '$2b$08$JGwdVmGyySJxtxGo1QkYXOgIEqbwYF80dnuSq1.Mj2Nt.jFBloqBa'),
    ('13101', 'Phạm Duy', 'XKT', 'CN Lái xe tải ≥ 20T', '$2b$08$s.urTQ2wPnvPngGPE.mwNez/5we9/bWzr52/bY4Cuv/ymLdX8C1gC'),
    ('13003', 'Đỗ Phi Long', 'XNL', 'Nhân viên lái xe', '$2b$08$0gRA94KthQplh3HpC5Cza.Vb4i3CCc9SuyZn1/cjipB96N6Bt5Bg6'),
    ('20061', 'Nguyễn Anh Tuấn', 'XCL', 'Nhân viên lái xe', '$2b$08$U2RoijpwcFkaRX0f/CzWYehGoAZtTMGE4pWrBPD7iJ6Hym.ynJ3BW'),
    ('21093', 'Phạm Tuấn Anh', 'XSC', 'CN sửa chữa cơ khí cối', '$2b$08$m.iEojRpaDnR6S0xiM/2Jes8cVMs0HNiKGgtwebBtZq9hbbumq5YW'),
    ('16070', 'Hoàng Anh', 'XSC', 'CN sửa chữa điện khu vực mỏ ca', '$2b$08$QyWeTd0.SwrFSkTn1groHe/pQR6gSlQD/oS9uDpZRyMDBpYv4j0ba'),
    ('13059', 'Trần Công Âu', 'XSC', 'Phó quản đốc', '$2b$08$j0IM22qn/Ca/RphRwlcGmOdaodW.rL6OA/PM.OeZCK7OgQRbCfIv.'),
    ('06056', 'Thái Văn Bảy', 'XSC', 'CN SC cơ khí nghiền than, bột liệu', '$2b$08$IuIXmEjV15pcdSPHo/tteu.NyLMBKDIQGzt9blHfnxbtmu0AUf6RS'),
    ('06034', 'Nguyễn Văn Bẩy', 'XSC', 'CN sửa chữa điện TBPT', '$2b$08$o7JGvPhKA6rY1TpZ4cpnZebKi0ILQAOqf9ARpLniql1hjCZuW029O'),
    ('21092', 'Nguyễn Duy Bình', 'XSC', 'CN hàn điện, hàn hơi', '$2b$08$igRe3jkPK5ME0rCMX1XeUeVNvFRj2GIyhFjT2ve/sOsA65Ll02JV2'),
    ('14068', 'Phạm Văn Bình', 'XSC', 'Tổ trưởng sửa chữa cơ khí nghiền xi măng', '$2b$08$5SRRyBC3s6de7JLqzoZJsuXc1AtTW0tvD1RA.8Wh1BbZw75ers/KW'),
    ('06101', 'Lê Quang Bình', 'XSC', 'CN sửa chữa điện động cơ', '$2b$08$J78GbDI3r6vfaJpMrPsk8.9OVjanIMlrzAFjPraobc9uIVbhpA0oG'),
    ('18013', 'Đào Văn Châu', 'XSC', 'CN sửa chữa điện khu vực mỏ ca', '$2b$08$5Q2KN60Yukjgz.vd9AMBoexE.OUfg8oB7YjVDtN7ubfOiFMdPJfgS'),
    ('13097', 'Hà Văn Chiến', 'XSC', 'CN sửa chữa cơ khí lò', '$2b$08$l1Nu1XvhZtpctW7bU3v0LOJwCZl2sVyxeFrukekx5/PZVxk9pbPrG'),
    ('06264', 'Nguyễn Văn Chỉnh', 'XSC', 'CN sửa chữa điện ca', '$2b$08$HRcOr/jGQb6RNPHujuEtLefUEH6UdewDRtfYzojM1gYNeGnf70vHm'),
    ('23085', 'Hoàng Cảnh Chung', 'XSC', 'CN SC cơ khí chuẩn bị liệu', '$2b$08$U2NZ0wLbULgyHFwoAr9SceVk1Gvnqh0B57oBbrXP3ASVvauQkLX0u'),
    ('06268', 'Nguyễn Thành Chung', 'XSC', 'CN sửa chữa điện ca', '$2b$08$g6lYeW4A5ElY0qqf1vmwredT.nv2/MQH7xshe6OlVD9gKOqXX.ebm'),
    ('17064', 'Nguyễn Xuân Chung', 'XSC', 'CN sửa chữa cơ khí cối ca', '$2b$08$t9cy/.zHC1Sb9nX9Fxi.l.ng/ErifVCEH6LMmaY13MgNsRkJxmMh.'),
    ('06059', 'Khổng Quốc Cơ', 'XSC', 'CN gia công cơ khí', '$2b$08$tCmr84UdtCHSpZvHOYUY1ecrt3mDAX8TQmUUWPW6.w5QTEfXD8nqa'),
    ('18053', 'Vũ Văn Cường', 'XSC', 'CN SC cơ khí nghiền than, bột liệu', '$2b$08$Q/YZ6ZYR.6esZ54OGY0WGe4uKsfOtUE1oJJtW65UTOdtdN526MJiC'),
    ('22157', 'Võ Đức Cường', 'XSC', 'CN sửa chữa điện động cơ', '$2b$08$qGH3BRhTVNmo9r8u.AwI5OLB3VTiW4LTD8Bd27CNdbq5s0Po6KcnS'),
    ('26006', 'Nguyễn Trọng Mạnh Cường', 'XSC', 'NV vận hành trung tâm hệ thống nhiệt khí thải', '$2b$08$8Z7MCFP3Qtmxexmms0w9x.Ot..hzbjHF6ubPEOyz0DkEKHnaDHfTC'),
    ('18016', 'Hồ Đại', 'XSC', 'CN sửa chữa cơ khí thiết bị phụ trợ', '$2b$08$Blyne9AKP4rZhVqSMM8cV.Zvc2zT.12UEvYO9kuoZgIHvSu26rMtC'),
    ('06031', 'Nguyễn Đức Đạo', 'XSC', 'CN sửa chữa điện ca', '$2b$08$wdbhxPAuxs5Pb8KKMtpym.tUzRSazxbX0MTWw7A1mbirnWNqSgHvi'),
    ('17062', 'Lê Văn Diện', 'XSC', 'CN sửa chữa điện động cơ', '$2b$08$Xfz2cX7GS21P1oGRP70R8utvV7NuCLodQwzcROJhzmHrYcDaP5ONW'),
    ('06281', 'Nguyễn Trung Đông', 'XSC', 'Tổ trưởng sửa chữa điện động cơ', '$2b$08$VSRaMA45v5cDbLl99NFF3uzO6C1qufioWT9ZdOP4DpMHbpy/XeSF.'),
    ('23106', 'Đoàn Trung Du', 'XSC', 'CN SC cơ khí lò', '$2b$08$XUarpZaRlCoDxSfNmps4uO80hubGd/0H9Pq1ptc7097bLeuxmiodq'),
    ('13095', 'Nguyễn Công Đức', 'XSC', 'CN SC cơ khí nghiền than, bột liệu', '$2b$08$15sHY0yTDOzVRvb/VfOFHuwnxD23XRaULFKqnKsCmcfHuEGJ5T3GS'),
    ('22161', 'Phạm Hùng Đức', 'XSC', 'CN lái xe cơ giới', '$2b$08$H.LLZi4FSUpC0T9w79GhcOXZTjtzNQqCBzUK75BzV0JLy9rfgQMAe'),
    ('17075', 'Đỗ Tiến Dũng', 'XSC', 'Tổ trưởng bôi trơn', '$2b$08$vPH2FHX7upkfQlokf84xXe9/cdLl/059QHitgpJ7t4rhvfbjBubHG'),
    ('10003', 'Phan Văn Dũng', 'XSC', 'CN hàn điện, hàn hơi', '$2b$08$WzGvC579OxbVB70A6RH4D.qE5gMtvEaGq55CY2TKCfZ4pzJ3L2zqK'),
    ('13116', 'Nguyễn Tiến Dũng', 'XSC', 'Tổ trưởng sửa chữa điện ca', '$2b$08$4T0Sdo3V2157n5mI1BtHEuzyQDI28ezWDdpOGTeJB1JHzsPUrsKWy'),
    ('06282', 'Trần Văn Dũng', 'XSC', 'CN trạm điện ca', '$2b$08$aTqq3VMoA0M2rsNWstiR5eV1IOxvpbt0KjUvyfn1CtJoVi3HyS4eG'),
    ('20087', 'Phan Đức Dũng', 'XSC', 'CN sửa chữa cơ khí cối ca', '$2b$08$B56R5s4fBy8L2lAfSHbHreQ7brVq6AJDaWnEsStzPuadblFkeuuX6'),
    ('22184', 'Đỗ Danh Dũng', 'XSC', 'NV kế hoạch bảo trì ngăn ngừa điện', '$2b$08$jJzE/tjRBUhePfoXBfg65eWyUKe40qUnGaZ8GONYorfKcuFoxEK5m'),
    ('06182', 'Phan Quang Dương', 'XSC', 'CN lái xe cơ giới', '$2b$08$/H1TgHN.lJic8IspXa9h/eOvNWXx9WV5q8REzmxRZwrBzh7Dk3zAW'),
    ('10094', 'Phạm Văn Đường', 'XSC', 'CN gia công cơ khí', '$2b$08$elRNy39RpYduNUmQTFBTKO2x47sYIV0aEK7pk6Fy7007rfWJmn0ca'),
    ('26005', 'Lê Hữu Duy', 'XSC', 'NV vận hành trung tâm hệ thống nhiệt khí thải', '$2b$08$2Akb4OVomUGkoxEWzTx4Ne0CMyWORsetY50kwI7IFH9deb8pi3NCS'),
    ('23100', 'Tăng Vũ Em', 'XSC', 'ĐC SC cơ khí lò, nghiền than, bột liệu', '$2b$08$cEQfsxLTfjJc5qSlP/5pQukfneyeuZBdvfwOSKUBhWdIO1JNGSlQe'),
    ('08016', 'Võ Minh Hải', 'XSC', 'Tổ trưởng sửa chữa cơ khí TBPT', '$2b$08$cwU2QQBiGhRM5UKwuKbGpOaRxwewxjkbm.m.BNN4usrPPfJ2WgfHS'),
    ('13093', 'Lê Hữu Hải', 'XSC', 'CN lái xe cẩu tải trọng ≥ 50T', '$2b$08$yu2CiYf2JLtKbkXhIaPQ6upsnyGpQa.GlnHbAmOA8mUEnEQms3Eki'),
    ('20064', 'Phùng Đức Hải', 'XSC', 'CN SC điện PLC, đo lường, điều khiển', '$2b$08$tW15Bcn.fGcYXRRSq9LsQ.bZemf2IldZHt8V8VWqYB634t5aOuH/K'),
    ('06195', 'Nguyễn Hồng Hải', 'XSC', 'CN sửa chữa điện ca', '$2b$08$rdI3qFtkRJlYjAtE5IZmR.56vcG7jCvkfItZkblbhdM2FJsqnPEfK'),
    ('12018', 'Bùi Đại Hải', 'XSC', 'CN sửa chữa điện TBPT', '$2b$08$x.623qyn.ZpQMeFpMRuLzuImEnPMQf55yJ.rn8KbApMSE4IummV8i'),
    ('26001', 'Nguyễn Đăng Hải', 'XSC', 'CN vận hành thiết bị hệ thống nhiệt khí thải', '$2b$08$OBouXsc.9Hr5deTPgOUPDexWDTKAWypoMCtpe62hoRXDdtjHHThDy'),
    ('10006', 'Vũ Văn Hân', 'XSC', 'CN sửa chữa cơ khí nghiền xi măng', '$2b$08$lHbGzuJ83nLkgdxNE16GweagLdu6UeijIPCBIJpyFeu6Md9MfVTBO'),
    ('13085', 'Phan Thanh Hạnh', 'XSC', 'CN sửa chữa cơ khí cối ca', '$2b$08$g2cBZ4DJ8MW01oSmhN7.4eRIUlOyX7RgdbIq6rEO3bURvi2FrrZvW'),
    ('21095', 'Phạm Văn Hảo', 'XSC', 'CN sửa chữa điện ca', '$2b$08$Rk.3k614/DtNoxoaKbb7yeStbj0LO6MHgF95GmKlHVP1u5WAH3qDG'),
    ('13113', 'Nguyễn Trọng Hiệp', 'XSC', 'CN sửa chữa cơ khí thiết bị phụ trợ', '$2b$08$csCxSA/xsV.xlT8DzPvmLeXFMerDchU0x1.Ge5pX/nt9oH.xjlpZi'),
    ('06067', 'Triệu Văn Hiếu', 'XSC', 'CN trạm điện ca', '$2b$08$yeEAVPBB4uX5Pfac6ECGw.jTPKAN07w6MKMEhEtO9qyO1HaCzWY.y'),
    ('16031', 'Vũ Hòa', 'XSC', 'CN sửa chữa điện động cơ', '$2b$08$1E89qDnoyUHpmvu7L6RhTOSsS89Qgf17O9VPs44/mqhBmJYHNL1Ti'),
    ('26007', 'Nguyễn Đăng Hòa', 'XSC', 'NV vận hành trung tâm hệ thống nhiệt khí thải', '$2b$08$WbHleb.CZMul4CTzbSwnAuLjGlfqEfHZIw6k0HJ38kx2NdxUvvRgW'),
    ('09192', 'Lê Đăng Hội', 'XSC', 'CN SC cơ khí nghiền than, bột liệu', '$2b$08$g0WG/vnR2o8gmRX0kiposO7Nb/fuTTIl1NxyaN.1aLittvMa4c9cS'),
    ('06188', 'Nguyễn Văn Huân', 'XSC', 'CN lái xe cẩu tải trọng ≥ 50T', '$2b$08$slIEupx7gfBUPu88cA5Qt.ZmFMXZrf7Xmo5XATURqDGlqwOu.o1da'),
    ('18051', 'Nguyễn Chí Hùng', 'XSC', 'CN sửa chữa điện ca', '$2b$08$n9tppsQRiIqbzd/GOUajruI9SCWT0/3yDnerqW34LwI0B7I3vs/7m'),
    ('11070', 'Lê Văn Hùng', 'XSC', 'NV kế hoạch BTNN cơ khí', '$2b$08$LNYIcF3KljcU7XlBZOhkzOnPtRRa/V6rAMHlSnKn07GtVTHXiKDtC'),
    ('08015', 'Nguyễn Mạnh Hùng', 'XSC', 'Đốc công sửa chữa điện PLC, đo lường, điều khiển', '$2b$08$0g7rIF1CV.EMOivmdFb/6uSzz1mJquaLVMwx4AyPGwjihphaTrat2'),
    ('06019', 'Mai Viết Hùng', 'XSC', 'CN sửa chữa điện TBPT', '$2b$08$hEs42ys88dpvK73yWPAHwu29hrcXNDa8J.0Bqp9Em/eZC01mzYZsG'),
    ('10016', 'Nguyễn Thanh Hưng', 'XSC', 'CN sửa chữa cơ khí nghiền xi măng', '$2b$08$OW3sixD9Wreh7eUGKeA4ruOvP0GL0H3GI1dfeUvxPRAi0UAvz/Te2'),
    ('06270', 'Trần Đại Hữu', 'XSC', 'CN sửa chữa điện ca', '$2b$08$ZiTK1EAn7hwDCBS0jshjfOgaypujZy/jOWsTrb5awJdFkoVt6ePX2'),
    ('18030', 'Lương Minh Huy', 'XSC', 'Tổ trưởng gia công cơ khí', '$2b$08$058RsmvZjTMVPbqIGgeBQOYoxZvquvhnHMG0aTuU1Vd66uPvbo56W'),
    ('25001', 'Lê Văn Huyến', 'XSC', 'NV kế hoạch bảo trì ngăn ngừa điện', '$2b$08$NXR9NUJdQuEVu0IS2let8uSaYGfTvCTo1V0cV56IV/m1G49cD9/pG'),
    ('06269', 'Trần Thành Khiêm', 'XSC', 'CN SC điện PLC, đo lường, điều khiển', '$2b$08$K7b9etV.RvGIWxNpWEp73u7aiKtKJL/eWcscBCgMABFFCPOpSTKZe'),
    ('12005', 'Phan Văn Khoa', 'XSC', 'CN sửa chữa cơ khí cối ca', '$2b$08$LTAdFoeLlJPzC//MRBn9cuNdohcmfMVzskChFc8D3tZXYIFZwzWDm'),
    ('10005', 'Đinh Văn Khoa', 'XSC', 'CN hàn điện, hàn hơi', '$2b$08$6xekyp33yzepyxtgSBJ2zOupA3NkT50D1VBwBBprv8DUej27uiHBm'),
    ('22159', 'Đoàn Trung Kiên', 'XSC', 'CN sửa chữa cơ khí chuẩn bị liệu', '$2b$08$csy.HLPMqwFg4jOBpg0VLOwD1kDy9vm/MeAgD6G6Fn4CmD1oGE5t2'),
    ('21086', 'Nguyễn Thành Lâm', 'XSC', 'TT SC CK nghiền than, bột liệu', '$2b$08$2/FG1S.j26fVeHR4iLAaPek7lwJWjV1w28kdrylphEUAE1WM8.6dG'),
    ('06334', 'Đoàn Thị Hương Lan', 'XSC', 'Nhân viên tổng hợp', '$2b$08$NbYbNgaNM4mUG1IByYI6ceJz5fnvIRbKri.FrPo049x/l46LcFmoS'),
    ('06341', 'Bùi Văn Lập', 'XSC', 'CN bôi trơn', '$2b$08$ebIDXPz5g.a386ATyNY9Kughtz5O4N7K1bWFKBtbf5tEiY9XuoN/e'),
    ('06310', 'Nguyễn Văn Lợi', 'XSC', 'CN sửa chữa cơ khí ca', '$2b$08$36VJRHxUEMaMLJYcPvnVgu6mlVgEckVrQEY06O2/C3A63nUU4ZEL.'),
    ('09022', 'Ngô Viết Lợi', 'XSC', 'ĐC SC cơ khí lò, nghiền than, bột liệu', '$2b$08$nIkJ5LZIwYRENdayMq5ULOfs.cGMMYzskBj4fnWAfm4mUHOtK3aw6'),
    ('18014', 'Nguyễn Văn Long', 'XSC', 'Tổ trưởng sửa chữa cơ khí ca', '$2b$08$pYp3vJVxrZVJyKSbVNucX.DtjAjI2FKBPdzyl8q8yROQO7V2Td6fW'),
    ('14006', 'Lưu Thành Long', 'XSC', 'ĐC kế hoạch bảo trì ngăn ngừa', '$2b$08$HfJnUvCpYhuo2ynBPT3qbuFm9v9oPjH1DqMq3DsWTsfJg34uMRqAG'),
    ('26008', 'Vũ Thành Long', 'XSC', 'NV vận hành trung tâm hệ thống nhiệt khí thải', '$2b$08$3jkvlLoqpBQ2mPC5r.LEQ.ZyYuHPpSFLY5Mq.ubUvSkfd/YyuM2Ne'),
    ('17006', 'Hoàng Thăng Long', 'XSC', 'Tổ trưởng sửa chữa điện khu vực mỏ', '$2b$08$HhFEWcWachl2a07Bdt654OHi2a0g6n1pBbU3S9jqWf74PtceJ4zH6'),
    ('06097', 'Phạm Tuấn Long', 'XSC', 'CN SC điện PLC, đo lường, điều khiển', '$2b$08$/cEGD/2DZtMd2LKCDgyvh.X8fmDbHyWElObD4cJzuvXKS1jPfN5x6'),
    ('13111', 'Trương Công Luyến', 'XSC', 'CN SC cơ khí nghiền than, bột liệu', '$2b$08$QzuItRLUjpcMe0Em4j8IQeoezxSIS/h3iMcVTyApLY6UNqPUXWFPi'),
    ('15043', 'Bùi Quang Nam', 'XSC', 'CN sửa chữa cơ khí cối ca', '$2b$08$uVPwyk9A5pBrSyG9nnyFe.lfkAParjg3//Sber6wzyz.MJvqttice'),
    ('13089', 'Đồng Đức Nam', 'XSC', 'CN sửa chữa cơ khí cối ca', '$2b$08$uCSlaIwGrOkmL8PO83CGOeQTcp0fgz8EuiPz8HoRnxYv58xHAnzXa'),
    ('17063', 'Vũ Văn Nam', 'XSC', 'CN SC điện thiết bị phụ trợ', '$2b$08$.qcUFfMNg1yOsVyY9xhC8uLLDtmBlWUsDJD5JHPdJUNPQyM3Xoy3i'),
    ('13053', 'Vũ Văn Nghĩa', 'XSC', 'Tổ trưởng sửa chữa cơ khí chuẩn bị liệu', '$2b$08$a1GIkiWYOirNejqEmHHg/.MxRR471wnpB7aVNAmillQCiJxRMMQqi'),
    ('08022', 'Nguyễn Ngọc', 'XSC', 'Đốc công SC điện động cơ, động lực', '$2b$08$iNv2.YkCtj.ufcL4iBFCpuYrZ10haVFKoKuAKze/biEwfuqimMEoO'),
    ('06279', 'Phạm Trọng Nguyên', 'XSC', 'Tổ trưởng sửa chữa điện ca', '$2b$08$lw7R0PlZ2kNcrw9PUeWmS.kvXxu/dE01mFuKfbtMibOv4Rim.VTMq'),
    ('06103', 'Trần Văn Nguyện', 'XSC', 'CN sửa chữa điện động lực', '$2b$08$IyGkL3U8mrITAKdoF3yzN.XCgUE7v2QJor.pbLRJ/Gd34A6od62Pi'),
    ('18015', 'Hồ Danh Nhân', 'XSC', 'CN SC cơ khí nghiền than, bột liệu', '$2b$08$6eNzuBqyBTzkBsRj5Y0TL.crdDe2lluCroTYYTjs5LPbAbQ4VTHau'),
    ('18054', 'Nguyễn Văn Nhớ', 'XSC', 'CN bôi trơn', '$2b$08$ubTPy/jRweRpGF6IOD.T3eiboSrT/ElKTlBpCRlw0fM0hteZ/055O'),
    ('14018', 'Nguyễn Ngọc Ninh', 'XSC', 'CN hàn điện, hàn hơi', '$2b$08$NiOS2Q37694fTXbyK2aMm.3pOzu1XLSEWz8fuuylvBveO1OeaADSa'),
    ('13057', 'Vũ Nam Ninh', 'XSC', 'TT SC điện PLC, đo lường, điều khiển', '$2b$08$HI.iVsmbQ4/ixSzi8QncluKGhfZMc2FlDt7bB/JLmYnD891zoFAa6'),
    ('06336', 'Nguyễn Quốc Phong', 'XSC', 'CN bôi trơn', '$2b$08$f9YQ9EDRGr3QloO7ut9T0.wopV2VTy1jQe0.Jz4Qkij46OzSv77hS'),
    ('06105', 'Nguyễn Đỗ Xuân Phong', 'XSC', 'Đốc công sửa chữa điện TBPT', '$2b$08$mBNwNIvzoDm5xTzt6DBq3.mewOHstgrmE0k5PaCWHrHqjcyXdxPKi'),
    ('10002', 'Đào Xuân Phóng', 'XSC', 'CN hàn điện, hàn hơi', '$2b$08$roqw7z/IVM/HFnjwGxSwJemQhHBxEmdBulD8aA/cPsKvQmAlP3RWO'),
    ('11034', 'Huỳnh Văn Phú', 'XSC', 'TT sửa chữa cơ khí ca', '$2b$08$5hdq6rqoodriyGrveV6fUejAYPGzBJ26p9qb84UFwT384h4xEJTaO'),
    ('06089', 'Trần Tấn Phước', 'XSC', 'CN sửa chữa cơ khí lò', '$2b$08$WrI/H6HVZ2MDifdEnSTxf.8mZa2BzHj.yca3j3OCUeccDJsMsPqLe'),
    ('17039', 'Hoàng Trọng Phương', 'XSC', 'Đốc công gia công cơ khí', '$2b$08$PcPF887s3D0xeZdXV5xKae8g7zcnZZ2lk1OCNVu34GIjtjNY0tgR6'),
    ('06343', 'Đào Hồng Quân', 'XSC', 'CN sửa chữa cơ khí', '$2b$08$CcOEzHSavhmTKIJD7FX2deSlus5wJEuOhAU3i/iYTx8TmJAeR.1ES'),
    ('09083', 'Chăng Thái Quyền', 'XSC', 'Phó quản đốc', '$2b$08$8AozjdhrL6SHufIu9.4AN.9YBqT6IPwRcaE9snabRHFeHe7LmM.BS'),
    ('06337', 'Lưu Đình Quyền', 'XSC', 'CN bôi trơn', '$2b$08$OllxBFrOAvyMF/Qc8M..E.Vj/Zir3xNvMb4sk9.WReBqi3Ryt7/6q'),
    ('21094', 'Hà Xuân Quyết', 'XSC', 'CN sửa chữa điện thiết bị phụ trợ', '$2b$08$eBrytkeVWesM75gIHVl/Ne4se6aioDBQQPlUjhKSHZenE1jId8792'),
    ('18059', 'Nguyễn Lý Sáng', 'XSC', 'CN sửa chữa cơ khí vô bao', '$2b$08$BOTiIeyN1tm.5EIoHQDX0utBCAXS4XifBMcplJbMAPLU1WPp4LHFW'),
    ('15061', 'Phạm Trường Sơn', 'XSC', 'CN sửa chữa cơ khí chuẩn bị liệu', '$2b$08$4/YSZzzFMOa/1JqsZlWFNev09twhlbIBLUVgbfNFoPaTQpxercuWG'),
    ('16006', 'Mai Hoàng Sơn', 'XSC', 'Tổ trưởng SC điện Động lực', '$2b$08$LrX6TSP.kDbtg254C/Jex.ZNWc4sIACbP9RhESSAFgJZWdgYI7WRm'),
    ('06045', 'Phạm Văn Sơn', 'XSC', 'CN sửa chữa cơ khí ca', '$2b$08$PIS6TKmhQYXQ39V9J5hmruHGfyIEtU7XD5rL4KMLXc.gZCeqPBJXu'),
    ('06070', 'Nguyễn Huy Sơn', 'XSC', 'CN trạm điện ca', '$2b$08$0j7jM7/wgvmV5VjrUlk9SuVETGIR3pt4H1bzKqe1J6BMTtEezzNjG'),
    ('06099', 'Nguyễn Văn Sửu', 'XSC', 'CN sửa chữa điện khu vực mỏ ca', '$2b$08$V2R21VKjBH3yUZsFNr22c.eOHzX4cwrNQtmGiy2y9APudJPy8v6Vi'),
    ('09196', 'Lê Văn Sửu', 'XSC', 'CN sửa chữa cơ khí chuẩn bị liệu', '$2b$08$eoCnKF2qa2jJo0fuj7ge5u1hIdZzX9jj4g72bk9gPxajN5F5S5Hkm'),
    ('17029', 'Liêu Đình Tâm', 'XSC', 'NV kế hoạch BTNN cơ khí', '$2b$08$7NPsQPUI7a2DbZ0db.5D7.4n5QBue6VfAMT92GQKNpzcYSgpMnA/G'),
    ('06017', 'Văn Tân', 'XSC', 'TT sửa chữa cơ khí ca', '$2b$08$XGPA5q8zZ8cAjvVIU/ZQdOaC3Ilkt.T5tETIPD32M2xvMD9RJpf/6'),
    ('06092', 'Nguyễn Hoàng Tân', 'XSC', 'CN sửa chữa cơ khí cối', '$2b$08$XY7dNZ1wYnE82dWY47uRKOrwjdip06ArVV7cNUaxuGt7sgPSdeg3u'),
    ('06047', 'Nguyễn Trọng Tân', 'XSC', 'CN sửa chữa cơ khí', '$2b$08$h91Q9smh2dEvWwcrwOejRer9oEYDAypbOke.7M1FDK7V3kKgizHmO'),
    ('17065', 'Nguyễn Xuân Tấn', 'XSC', 'CN gia công cơ khí', '$2b$08$Li7TdhNjA7.WQ.T/YbpO0OQ1Bnjus6Dmn5NzGu62PEuR50uEvLYN2'),
    ('10092', 'Chu Văn Tấp', 'XSC', 'CN gia công cơ khí', '$2b$08$nQfVf6ezJ9.f1xXt148/0.TzsEpoDRyp.G8r/63AXv.FDMG/KvGOW'),
    ('23105', 'Đào Ngọc Thạch', 'XSC', 'CN gia công cơ khí', '$2b$08$e5/I9iFBp5hSulMwR158luUVr3o.sTlwZwhCJlPV2fgRbi2stkyDa'),
    ('13052', 'Phạm Xuân Thạch', 'XSC', 'Tổ trưởng sửa chữa cơ khí vô bao', '$2b$08$xlvW1mr4AdSY.1ol0G9IH..qHt8XvKEgW1Vio/hrT9xOrV1nPM8pq'),
    ('06257', 'Nguyễn Văn Thái', 'XSC', 'CN sửa chữa cơ khí vô bao', '$2b$08$Qsj86SXdoeMAbKcbe1.LC.FzUXtKhXFVdHdRUeEn7fr2piZsQmimy'),
    ('06106', 'Đặng Văn Thận', 'XSC', 'TT SC điện PLC, đo lường, điều khiển', '$2b$08$KFEYxBdTuEq/tJsdLPCUzO0abL6ch./6ETNiu/lpxXcKJjTZWiCA6'),
    ('06249', 'Võ Minh Thắng', 'XSC', 'CN sửa chữa điện ca', '$2b$08$bqFid3G.5dIQlgWSTdYqF.yCsj1c4PGHbQlCY.CQdvcLUdU0YcVeG'),
    ('09194', 'Trần Văn Thắng', 'XSC', 'CN sửa chữa cơ khí ca', '$2b$08$GkOE.PyaVi7tePTcCM0ase8j9jZu53txhXdJRewZqEU2SHLJOCvnK'),
    ('10109', 'Huỳnh Quốc Thanh', 'XSC', 'Quản đốc', '$2b$08$EXEDWR97lhZg7o2Vs0YNT.eoFcDDAHQ4e6bBe4Z/FFXeczw4XmQcO'),
    ('06093', 'Lê Hồng Thanh', 'XSC', 'CN hàn điện, hàn hơi', '$2b$08$8Hyq/NfL3s4HElc4gLYiSO6TjVXTJd1wl4mc1NMxzcd7rNAYxcWDa'),
    ('13086', 'Mai Chí Thanh', 'XSC', 'CN bôi trơn', '$2b$08$Qh7M2oBuQI/vuCu7MTIByOMpXCBXs99AWxWhjCBtzTSNQN.1hqElK'),
    ('11075', 'Lưu Hải Thanh', 'XSC', 'Tổ trưởng sửa chữa điện ca', '$2b$08$oqoCkYoVlWjMAyz.d1yrpOHfvegMJWKMu6uRXcVasLOdQqo/PvReO'),
    ('13099', 'Hồ Văn Thành', 'XSC', 'CN sửa chữa cơ khí nghiền xi măng', '$2b$08$/EXk7CF9acW.XR4ACpEItOoSvOjh0jkA1/l7DMc.fb9C9g1uowbse'),
    ('22158', 'Phạm Văn Thành', 'XSC', 'CN SC điện PLC, đo lường, điều khiển', '$2b$08$1Vs29lfnVKxsRd39ik/8z.zIq733VjttI/PGCJY12gZeCn67zhLJu'),
    ('13055', 'Trần Quốc Thiện', 'XSC', 'NV kỹ thuật sửa chữa cơ khí', '$2b$08$iOg0bXSbCf7AUu5s6lob1ubnS5WsYTMHLwPY3WuSfLX6Yq6EFtQMa'),
    ('14029', 'Trần Quang Thịnh', 'XSC', 'CN sửa chữa cơ khí thiết bị phụ trợ', '$2b$08$WBCO2gcgSFhOtBz.H2JH4u6ONuWOoWYZ8FRH1S9Ov8OKREzEjty6O'),
    ('06058', 'Trần Đức Thọ', 'XSC', 'Đốc công SC cơ khí cối, chuẩn bị liệu', '$2b$08$e4U5koIEJaa0Nr5MwqS4hO0Ch9SoecBqj.M/kds1hZqb7JtEaLdWu'),
    ('08063', 'Lê Phong Thu', 'XSC', 'Tổ trưởng sửa chữa cơ khí lò', '$2b$08$znuUnqJ78o7/Eop/AE.6x.J5RyKn7Tcc.sQjdiy8hJcNjYHOLxozO'),
    ('06313', 'Đỗ Minh Thuấn', 'XSC', 'CN sửa chữa cơ khí ca', '$2b$08$tlngZpbiwYPSD7r7ebd4repGScXDj5x5gg10vQq1AX5HUMdCs8u9u'),
    ('09191', 'Trần Tiến Thuần', 'XSC', 'CN SC điện PLC, đo lường, điều khiển', '$2b$08$qZutYTwg.GkUbA9sXzUVUeHLkVJ6hTcGIyvcSu7BIh4guEgmSp4mC'),
    ('20063', 'Bùi Đức Tiến', 'XSC', 'CN sửa chữa cơ khí vô bao', '$2b$08$benky6hYmA1PhmaNfr.3WOmTx0YuJxuXGX33QnlUer8FyfE5YHhEq'),
    ('13054', 'Nguyễn Minh Tiến', 'XSC', 'NV kế hoạch bảo trì ngăn ngừa cơ khí', '$2b$08$uy6sNjgWk4cGlCrHzZBdduPX1feHJg5PGWkMvsaPHqq/D8Z/W2Md6'),
    ('06259', 'Nguyễn Trọng Tiến', 'XSC', 'CN SC điện PLC, đo lường, điều khiển', '$2b$08$kCUdhfaQwuS9MakTjru0c.uXk26qSJhom0H2wYKmUta4pyd2iBx7W'),
    ('06258', 'Nguyễn Văn Tình', 'XSC', 'CN SC điện động lực', '$2b$08$6BuEsxFJxovup7vBORlgye0FIiOsa1adMIYUhbqoRUwUa2HV784M6'),
    ('06300', 'Dương Thanh Trúc', 'XSC', 'CN sửa chữa cơ khí TBPT', '$2b$08$KYGHZFuAREXMbwY1CnqvQ.piz1HGxiDw5MLWG2acA3JpbgZJNA23S'),
    ('18012', 'Hoàng Mạnh Trực', 'XSC', 'CN sửa chữa điện động lực', '$2b$08$hl.8ByfkzOxe1GwlmRs2LefZD/86IAY8jOmzGdesyl3ovReBb8WXW'),
    ('21099', 'Nguyễn Ngọc Trung', 'XSC', 'ĐC SC cơ khí cối, chuẩn bị liệu', '$2b$08$.1DvriV2MnFLtknKv238bOk2UynWH0aR3CqEHFO5agg5SHrtGNSDa'),
    ('10004', 'Lê Văn Trường', 'XSC', 'CN sửa chữa cơ khí lò', '$2b$08$xZWLx2p0iC5c9O6PCEU0e.WCaCEZEwdJKRoKMq1SaJkTutw2JjytS'),
    ('26004', 'Phạm Đình Trường', 'XSC', 'CN vận hành thiết bị hệ thống nhiệt khí thải', '$2b$08$FzC2sEiOWqi1z2VAXCXpYu8359q2tYrxBHgUU6iMEocpOTYW7B3Bu'),
    ('06088', 'Lâm Hồng Tú', 'XSC', 'CN sửa chữa cơ khí cối ca', '$2b$08$aJrelYNtWd4EsN9hVFO2SeiJh42jehJ3xPrPsOYUrjYIQU2KxV5/e'),
    ('13096', 'Đinh Văn Tú', 'XSC', 'CN hàn điện, hàn hơi', '$2b$08$OZSz117fgnjkdljRzVDTI.io7kbByhoygPxGL4sUYLnnm9r8r/ZDq'),
    ('26003', 'Phan Thành Tú', 'XSC', 'CN vận hành thiết bị hệ thống nhiệt khí thải', '$2b$08$IpOaEUztSsmweZUYsQlmbutTJGod5CXq4j15KzHAMF.HkPa8c7b/W'),
    ('06342', 'Nguyễn Đăng Tứ', 'XSC', 'CN sửa chữa cơ khí ca', '$2b$08$m0CEuU3bSgAGSM9XkD4Gz.2uqgzVL81UbEGgYOvnx0xlYAcF8bxAO'),
    ('06319', 'Đặng Văn Tuấn', 'XSC', 'CN sửa chữa cơ khí ca', '$2b$08$Q/Ba4xya9eYf.13cdhqdeu2.HG..g518hPt90rsYBzAtBuKZI68DC'),
    ('17067', 'Đoàn Quốc Tuấn', 'XSC', 'CN sửa chữa cơ khí cối ca', '$2b$08$dRC7V40wk4ZuFm2je/Dnd.C6NbUmzsnqMLiiQogGV9B9FHDHbAryu'),
    ('13120', 'Trần Minh Tuấn', 'XSC', 'CN hàn điện, hàn hơi', '$2b$08$JkfGtXRquNColW.fOC7sNOP9fZRgWC0ztjGkGr.Tf1Hjtev.5Nqzi'),
    ('06271', 'Lê Đình Tuấn', 'XSC', 'CN sửa chữa điện khu vực mỏ ca', '$2b$08$VA7w3LleqDfHELG3hzF98O/a.MjX0f4SA62Pw0UqME0vbOLEVyjZi'),
    ('06276', 'Nguyễn Anh Tuấn', 'XSC', 'TT sửa chữa điện ca', '$2b$08$sKBD2Q7O/YhtitH28kysku2RXislcw.djwown0MPo5ZaUCZnExJ9G'),
    ('13098', 'Đinh Văn Tuấn', 'XSC', 'CN sửa chữa cơ khí ca', '$2b$08$TfXj2D9k8xa16CdLIpKfB.kVZk7TFepeNiFnFu/C.YFP586sfd/VS'),
    ('06091', 'Đinh Xuân Tuấn', 'XSC', 'CN SC cơ khí', '$2b$08$6YVvWiMLj1mmSxnxEYMTjuEoPCNqhJqDHyPwIfr6N.KVdBCiiL7he'),
    ('26002', 'Trần Minh Tuấn', 'XSC', 'CN vận hành thiết bị hệ thống nhiệt khí thải', '$2b$08$NCYClz8bjvbyyaE/jDUm2OesPFPOv98MWV93EalSJv68EmYYjPSW6'),
    ('10091', 'Nguyễn Thanh Tùng', 'XSC', 'CN gia công cơ khí', '$2b$08$Iy5w8cuLAwT/GzgCa4TMw.8lgDZLA5FYqR208LxU5SM0UwirYqUw.'),
    ('09110', 'Vũ Văn Tùng', 'XSC', 'CN SC cơ khí thiết bị phụ trợ', '$2b$08$f81zfREYTYvXpCxg3Rh0aeK4.RCqLe7SxW4kW8Tub7eGdV7A2fvIe'),
    ('06076', 'Đoàn Dương Tùng', 'XSC', 'CN sửa chữa cơ khí ca', '$2b$08$yGK0TFJxdXaH2nobhYMQCuKLo6NwP2xy22BOuI6wPZ7JUIx8kNh3y'),
    ('06260', 'Nguyễn Kim Tuyến', 'XSC', 'CN sửa chữa điện động lực', '$2b$08$dgUs7z8y.x81ngoQITanuO3WB6iCmrqY8.7PwueohCq4XiI3RoMDy'),
    ('11054', 'Trần Đình Tý', 'XSC', 'Tổ trưởng sửa chữa cơ khí ca', '$2b$08$7DsQGQYYXfM4bWwxFpUqVOzFe.3ZbwqOmDkxGXMPw5YQrVaJZ2lJO'),
    ('10099', 'Lê Hoàng Việt', 'XSC', 'Đốc công sửa chữa cơ khí xi măng', '$2b$08$W1TN9Z4KeRD7lbC4FdJ8S.ESCGBT48DvGHcBL7RzHu/jv2SBH7C3m'),
    ('18052', 'Nguyễn Phúc Vinh', 'XSC', 'CN sửa chữa điện khu vực mỏ', '$2b$08$VCzd951JmIk9jC3wUuZaguMOeFbFOeQ1A62t8yeRn0nePVS0WjUwq'),
    ('06263', 'Nguyễn Ngọc Vinh', 'XSC', 'CN trạm điện ca', '$2b$08$I1LqEgq71EKRKYThkJiNeOfTMHLRcg/2/oZyJLfemEYipeT2weEgO'),
    ('23101', 'Nguyễn Tuấn Vũ', 'XSC', 'Tổ trưởng sửa chữa cơ khí cối', '$2b$08$.smkiETJ6mv1r7wcsD6Ug.PF1r7irrVzDB83OXuBIZ.1B9D7dlmia')
)
INSERT INTO employees (employee_no, full_name, unit_id, job_title, pin_hash, active)
SELECT s.employee_no, s.full_name, u.id, s.job_title, s.pin_hash, true
FROM seed s JOIN units u ON u.code=s.unit_code
ON CONFLICT (employee_no) DO UPDATE SET
  full_name=EXCLUDED.full_name,
  unit_id=EXCLUDED.unit_id,
  job_title=EXCLUDED.job_title,
  updated_at=now();

-- Nguồn dầu Xưởng Clinker
INSERT INTO fuel_sources (code, name, owner_unit_id, active)
SELECT 'XCL_MAIN_TANK', 'Bồn dầu Xưởng Clinker', id, true FROM units WHERE code='XCL'
ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name, owner_unit_id=EXCLUDED.owner_unit_id, active=true;

-- Đối tượng nhận dầu XSC. QR token chỉ tạo khi chưa có; chạy lại không đổi QR đã in.
INSERT INTO fuel_consumers (code,name,owner_unit_id,category,location,qr_token,requires_work_area,active)
SELECT 'GRV55', 'Xe cẩu Grove RT760E - 55 tấn', id, 'vehicle', 'Nhà máy', encode(gen_random_bytes(24),'hex'), false, true FROM units WHERE code='XSC'
ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name, owner_unit_id=EXCLUDED.owner_unit_id, category=EXCLUDED.category, location=EXCLUDED.location, requires_work_area=EXCLUDED.requires_work_area, active=true, updated_at=now();
INSERT INTO fuel_consumers (code,name,owner_unit_id,category,location,qr_token,requires_work_area,active)
SELECT 'FORD-51D-68340', 'Ford 51D-68340', id, 'vehicle', 'Nhà máy', encode(gen_random_bytes(24),'hex'), false, true FROM units WHERE code='XSC'
ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name, owner_unit_id=EXCLUDED.owner_unit_id, category=EXCLUDED.category, location=EXCLUDED.location, requires_work_area=EXCLUDED.requires_work_area, active=true, updated_at=now();
INSERT INTO fuel_consumers (code,name,owner_unit_id,category,location,qr_token,requires_work_area,active)
SELECT 'FL-GREEN', 'Xe nâng xanh', id, 'vehicle', 'Nhà máy', encode(gen_random_bytes(24),'hex'), false, true FROM units WHERE code='XSC'
ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name, owner_unit_id=EXCLUDED.owner_unit_id, category=EXCLUDED.category, location=EXCLUDED.location, requires_work_area=EXCLUDED.requires_work_area, active=true, updated_at=now();
INSERT INTO fuel_consumers (code,name,owner_unit_id,category,location,qr_token,requires_work_area,active)
SELECT 'FL-YELLOW-NM', 'Xe nâng vàng - Nhà máy', id, 'vehicle', 'Nhà máy', encode(gen_random_bytes(24),'hex'), false, true FROM units WHERE code='XSC'
ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name, owner_unit_id=EXCLUDED.owner_unit_id, category=EXCLUDED.category, location=EXCLUDED.location, requires_work_area=EXCLUDED.requires_work_area, active=true, updated_at=now();
INSERT INTO fuel_consumers (code,name,owner_unit_id,category,location,qr_token,requires_work_area,active)
SELECT 'FL-MINE', 'Xe nâng vàng - Mỏ Tà Thiết', id, 'vehicle', 'Mỏ Tà Thiết', encode(gen_random_bytes(24),'hex'), false, true FROM units WHERE code='XSC'
ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name, owner_unit_id=EXCLUDED.owner_unit_id, category=EXCLUDED.category, location=EXCLUDED.location, requires_work_area=EXCLUDED.requires_work_area, active=true, updated_at=now();
INSERT INTO fuel_consumers (code,name,owner_unit_id,category,location,qr_token,requires_work_area,active)
SELECT 'CRANE-MITSU-54V-0341', 'Xe cẩu Mitsubishi 54V-0341', id, 'vehicle', 'Nhà máy', encode(gen_random_bytes(24),'hex'), false, true FROM units WHERE code='XSC'
ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name, owner_unit_id=EXCLUDED.owner_unit_id, category=EXCLUDED.category, location=EXCLUDED.location, requires_work_area=EXCLUDED.requires_work_area, active=true, updated_at=now();
INSERT INTO fuel_consumers (code,name,owner_unit_id,category,location,qr_token,requires_work_area,active)
SELECT 'CRANE-HINO-93A-54383', 'Xe cẩu Hino 93A-54383', id, 'vehicle', 'Nhà máy', encode(gen_random_bytes(24),'hex'), false, true FROM units WHERE code='XSC'
ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name, owner_unit_id=EXCLUDED.owner_unit_id, category=EXCLUDED.category, location=EXCLUDED.location, requires_work_area=EXCLUDED.requires_work_area, active=true, updated_at=now();
INSERT INTO fuel_consumers (code,name,owner_unit_id,category,location,qr_token,requires_work_area,active)
SELECT 'GENSET', 'Dầu chạy máy phát điện', id, 'purpose', 'Theo công việc', encode(gen_random_bytes(24),'hex'), false, true FROM units WHERE code='XSC'
ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name, owner_unit_id=EXCLUDED.owner_unit_id, category=EXCLUDED.category, location=EXCLUDED.location, requires_work_area=EXCLUDED.requires_work_area, active=true, updated_at=now();
INSERT INTO fuel_consumers (code,name,owner_unit_id,category,location,qr_token,requires_work_area,active)
SELECT 'CLEANING', 'Dầu vệ sinh - tẩy rửa thiết bị', id, 'purpose', 'Theo công việc', encode(gen_random_bytes(24),'hex'), true, true FROM units WHERE code='XSC'
ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name, owner_unit_id=EXCLUDED.owner_unit_id, category=EXCLUDED.category, location=EXCLUDED.location, requires_work_area=EXCLUDED.requires_work_area, active=true, updated_at=now();

-- Admin được tạo bằng db/create-admin.sql hoặc npm run db:setup. Không đặt mật khẩu trực tiếp trong file này.


-- DẦU XSC V1.0.6
-- Ngân sách năm, đơn giá tháng, nguồn giao dịch thủ công và audit chỉnh sửa.

CREATE TABLE IF NOT EXISTS annual_fuel_budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id uuid NOT NULL REFERENCES units(id),
  budget_year integer NOT NULL CHECK (budget_year BETWEEN 2020 AND 2100),
  amount numeric(16,2) NOT NULL CHECK (amount >= 0),
  note text,
  created_by uuid REFERENCES admin_users(id),
  updated_by uuid REFERENCES admin_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (unit_id, budget_year)
);

CREATE TABLE IF NOT EXISTS monthly_fuel_prices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id uuid NOT NULL REFERENCES units(id),
  effective_month date NOT NULL CHECK (effective_month = date_trunc('month', effective_month)::date),
  price_per_liter numeric(14,2) NOT NULL CHECK (price_per_liter > 0),
  note text,
  created_by uuid REFERENCES admin_users(id),
  updated_by uuid REFERENCES admin_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (unit_id, effective_month)
);

ALTER TABLE fuel_transactions
  ADD COLUMN IF NOT EXISTS entry_method varchar(20) NOT NULL DEFAULT 'qr';

ALTER TABLE fuel_transactions
  ADD COLUMN IF NOT EXISTS created_by_admin_id uuid REFERENCES admin_users(id);

ALTER TABLE fuel_transactions
  ADD COLUMN IF NOT EXISTS manual_reason text;

-- entry_method được kiểm tra ở API; giữ patch idempotent khi chạy lại.


CREATE INDEX IF NOT EXISTS idx_annual_fuel_budgets_unit_year
  ON annual_fuel_budgets(unit_id, budget_year);

CREATE INDEX IF NOT EXISTS idx_monthly_fuel_prices_unit_month
  ON monthly_fuel_prices(unit_id, effective_month DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_entry_method
  ON fuel_transactions(entry_method, occurred_at DESC);

-- View được tạo sau khi đã bổ sung toàn bộ cột giao dịch để tránh schema view cũ.
DROP VIEW IF EXISTS fuel_transactions_effective;

CREATE VIEW fuel_transactions_effective AS
SELECT
  t.*,
  CASE
    WHEN latest.action = 'void' THEN 0::numeric
    WHEN latest.action = 'correct' THEN latest.corrected_liters
    ELSE t.liters
  END AS effective_liters,
  COALESCE(latest.action, 'original') AS effective_status,
  latest.reason AS latest_adjustment_reason,
  latest.created_at AS latest_adjustment_at
FROM fuel_transactions t
LEFT JOIN LATERAL (
  SELECT a.action, a.corrected_liters, a.reason, a.created_at
  FROM fuel_transaction_adjustments a
  WHERE a.transaction_id = t.id
  ORDER BY a.created_at DESC, a.id DESC
  LIMIT 1
) latest ON true;
