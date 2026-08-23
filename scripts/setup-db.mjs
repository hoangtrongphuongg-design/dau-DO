import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { neon } from "@neondatabase/serverless";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

if (!process.env.DATABASE_URL) {
  console.error("Thiếu DATABASE_URL trong môi trường.");
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);
const schema = await fs.readFile(path.join(root, "db", "schema.sql"), "utf8");

console.log("1/5 Tạo/cập nhật schema...");
const statements = schema
  .split(/;\s*(?:\r?\n|$)/)
  .map((s) => s.trim())
  .filter(Boolean);
for (const statement of statements) {
  await sql.query(statement);
}

console.log("2/5 Nạp đơn vị và CBCNV...");
const employees = JSON.parse(await fs.readFile(path.join(root, "data", "employees.seed.json"), "utf8"));
const officialUnits = [
  ["BGĐ", "Ban Giám đốc"],
  ["PTH", "Phòng Tổng hợp"],
  ["PKT", "Phòng Kế toán"],
  ["PHC", "Phòng Hậu cần"],
  ["KTH", "Phòng Kỹ thuật"],
  ["PAM", "Phòng An toàn Môi trường"],
  ["PTN", "Phòng Thí nghiệm"],
  ["XKT", "Xưởng Khai thác"],
  ["XNL", "Xưởng Nguyên liệu"],
  ["XCL", "Xưởng Clinker"],
  ["XXM", "Xưởng Xi măng"],
  ["XSC", "Xưởng Sửa chữa"],
];
for (const [code, name] of officialUnits) {
  await sql`
    INSERT INTO units (code, name) VALUES (${code}, ${name})
    ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name
  `;
}
for (const code of [...new Set(employees.map((e) => e.unit_code))]) {
  await sql`INSERT INTO units (code) VALUES (${code}) ON CONFLICT (code) DO NOTHING`;
}

for (const e of employees) {
  const unitRows = await sql`SELECT id FROM units WHERE code = ${e.unit_code} LIMIT 1`;
  const unitId = unitRows[0].id;
  await sql`
    INSERT INTO employees (employee_no, full_name, unit_id, job_title, pin_hash, active)
    VALUES (${e.employee_no}, ${e.full_name}, ${unitId}::uuid, ${e.job_title || null}, ${e.pin_hash}, true)
    ON CONFLICT (employee_no) DO UPDATE SET
      full_name = EXCLUDED.full_name,
      unit_id = EXCLUDED.unit_id,
      job_title = EXCLUDED.job_title,
      active = true,
      updated_at = now()
  `;
}

console.log("3/5 Tạo nguồn dầu Xưởng Clinker...");
const xcl = await sql`SELECT id FROM units WHERE code = 'XCL' LIMIT 1`;
await sql`
  INSERT INTO fuel_sources (code, name, owner_unit_id, active)
  VALUES ('XCL_MAIN_TANK', 'Bồn dầu Xưởng Clinker', ${xcl[0].id}::uuid, true)
  ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, owner_unit_id = EXCLUDED.owner_unit_id, active = true
`;

console.log("4/5 Tạo danh mục đối tượng sử dụng dầu XSC...");
const xsc = await sql`SELECT id FROM units WHERE code = 'XSC' LIMIT 1`;
const consumers = [
  ["GRV55", "Xe cẩu Grove RT760E - 55 tấn", "vehicle", "Nhà máy", false],
  ["FORD-51D-68340", "Ford 51D-68340", "vehicle", "Nhà máy", false],
  ["FL-GREEN", "Xe nâng xanh", "vehicle", "Nhà máy", false],
  ["FL-YELLOW-NM", "Xe nâng vàng - Nhà máy", "vehicle", "Nhà máy", false],
  ["FL-MINE", "Xe nâng vàng - Mỏ Tà Thiết", "vehicle", "Mỏ Tà Thiết", false],
  ["CRANE-MITSU-54V-0341", "Xe cẩu Mitsubishi 54V-0341", "vehicle", "Nhà máy", false],
  ["CRANE-HINO-93A-54383", "Xe cẩu Hino 93A-54383", "vehicle", "Nhà máy", false],
  ["GENSET", "Dầu chạy máy phát điện", "purpose", "Theo công việc", false],
  ["CLEANING", "Dầu vệ sinh - tẩy rửa thiết bị", "purpose", "Theo công việc", true]
];
for (const [code, name, category, location, requiresWorkArea] of consumers) {
  const token = randomBytes(24).toString("base64url");
  await sql`
    INSERT INTO fuel_consumers (code, name, owner_unit_id, category, location, qr_token, requires_work_area, active)
    VALUES (${code}, ${name}, ${xsc[0].id}::uuid, ${category}, ${location}, ${token}, ${requiresWorkArea}, true)
    ON CONFLICT (code) DO UPDATE SET
      name = EXCLUDED.name,
      owner_unit_id = EXCLUDED.owner_unit_id,
      category = EXCLUDED.category,
      location = EXCLUDED.location,
      requires_work_area = EXCLUDED.requires_work_area,
      active = true,
      updated_at = now()
  `;
}

console.log("5/5 Tạo/cập nhật tài khoản Admin...");
const adminUsername = process.env.BOOTSTRAP_ADMIN_USERNAME || "admin";
const adminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
const existing = await sql`SELECT id FROM admin_users WHERE username = ${adminUsername} LIMIT 1`;
if (adminPassword) {
  await sql`
    INSERT INTO admin_users (username, password_hash, active)
    VALUES (${adminUsername}, crypt(${adminPassword}, gen_salt('bf', 12)), true)
    ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash, active = true, updated_at = now()
  `;
  console.log(`Admin '${adminUsername}' đã được tạo/cập nhật.`);
} else if (!existing.length) {
  console.warn("CHƯA tạo Admin vì BOOTSTRAP_ADMIN_PASSWORD đang trống.");
  console.warn("Đặt biến môi trường rồi chạy lại: npm run db:setup");
} else {
  console.log(`Giữ nguyên mật khẩu hiện tại của Admin '${adminUsername}'.`);
}

console.log(`Hoàn tất. Đã nạp ${employees.length} CBCNV.`);
console.log("Sau khi bootstrap Admin thành công, có thể xóa BOOTSTRAP_ADMIN_PASSWORD khỏi Vercel Environment Variables.");
