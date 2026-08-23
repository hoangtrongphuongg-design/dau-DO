import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { audit } from "@/lib/audit";
import { parseVietnamDateTimeLocal } from "@/lib/time";

const schema=z.object({
  request_id:z.string().uuid(),
  consumer_id:z.string().uuid(),
  employee_no:z.string().trim().min(1).max(20),
  liters:z.union([z.string(),z.number()]),
  occurred_at:z.string().min(1),
  work_area:z.string().trim().max(120).optional().default(""),
  note:z.string().trim().max(500).optional().default(""),
  reason:z.string().trim().min(3).max(500),
});
function litersValue(v:unknown){const n=Number(String(v).replace(",","."));return Number.isFinite(n)&&n>0?Math.round(n*100)/100:null;}

export async function POST(req:Request){
  const admin=await getAdmin();
  if(!admin)return NextResponse.json({error:"Chưa đăng nhập"},{status:401});
  let b:z.infer<typeof schema>;
  try{b=schema.parse(await req.json());}catch{return NextResponse.json({error:"Dữ liệu chưa hợp lệ"},{status:400});}
  const liters=litersValue(b.liters); if(!liters)return NextResponse.json({error:"Số lít phải lớn hơn 0"},{status:400});
  const occurred=parseVietnamDateTimeLocal(b.occurred_at); if(!occurred)return NextResponse.json({error:"Ngày giờ thực tế chưa hợp lệ"},{status:400});

  const [employees,consumers,sources,xsc]=await Promise.all([
    sql`SELECT e.id,e.unit_id,u.code AS home_unit FROM employees e JOIN units u ON u.id=e.unit_id WHERE e.employee_no=${b.employee_no} AND e.active=true LIMIT 1`,
    sql`SELECT c.id,c.owner_unit_id,c.requires_work_area,c.name FROM fuel_consumers c WHERE c.id=${b.consumer_id}::uuid AND c.active=true LIMIT 1`,
    sql`SELECT id FROM fuel_sources WHERE code='XCL_MAIN_TANK' AND active=true LIMIT 1`,
    sql`SELECT id FROM units WHERE code='XSC' AND active=true LIMIT 1`,
  ]);
  if(!employees.length)return NextResponse.json({error:"Không tìm thấy CBCNV đang hoạt động"},{status:404});
  if(!consumers.length)return NextResponse.json({error:"Không tìm thấy thiết bị/đối tượng"},{status:404});
  if(!sources.length||!xsc.length)return NextResponse.json({error:"Thiếu cấu hình nguồn dầu hoặc XSC"},{status:500});
  const employee=employees[0], consumer=consumers[0], xscId=String(xsc[0].id);
  if(String(consumer.owner_unit_id)!==xscId)return NextResponse.json({error:"V1 chỉ cho phép bổ sung giao dịch của XSC"},{status:400});
  if(Boolean(consumer.requires_work_area)&&!b.work_area)return NextResponse.json({error:"Bắt buộc chọn/nhập khu vực sử dụng"},{status:400});

  if(String(employee.unit_id)!==xscId){
    const auth=await sql`SELECT id FROM unit_authorizations WHERE employee_id=${String(employee.id)}::uuid AND unit_id=${xscId}::uuid AND revoked_at IS NULL AND valid_from<=${occurred}::timestamptz AND valid_to>=${occurred}::timestamptz LIMIT 1`;
    if(!auth.length)return NextResponse.json({error:"CBCNV ngoài XSC không có quyền XSC tại thời điểm giao dịch"},{status:403});
  }

  const rows=await sql`
    INSERT INTO fuel_transactions(request_id,source_id,consumer_id,receiver_employee_id,receiver_home_unit_id,consumer_owner_unit_id,liters,work_area,note,occurred_at,entry_method,created_by_admin_id,manual_reason)
    VALUES(${b.request_id}::uuid,${String(sources[0].id)}::uuid,${b.consumer_id}::uuid,${String(employee.id)}::uuid,${String(employee.unit_id)}::uuid,${String(consumer.owner_unit_id)}::uuid,${liters},${b.work_area||null},${b.note||null},${occurred}::timestamptz,'admin_manual',${admin.id}::uuid,${b.reason})
    ON CONFLICT (request_id) DO NOTHING
    RETURNING id
  `;
  let id=rows[0]?.id?String(rows[0].id):"";
  if(!id){
    const existing=await sql`SELECT id FROM fuel_transactions WHERE request_id=${b.request_id}::uuid LIMIT 1`;
    if(!existing.length)return NextResponse.json({error:"Không thể xác định giao dịch sau khi lưu"},{status:500});
    id=String(existing[0].id);
    return NextResponse.json({ok:true,id,message:"Giao dịch đã được ghi nhận trước đó; hệ thống không tạo bản ghi trùng."});
  }
  await audit({actorType:"admin",actorId:admin.id,action:"fuel_transaction_manual_created",entityType:"fuel_transaction",entityId:id,metadata:{employee_no:b.employee_no,consumer_id:b.consumer_id,liters,occurred_at:occurred,work_area:b.work_area||null,note:b.note||null,reason:b.reason}});
  return NextResponse.json({ok:true,id,message:"Đã bổ sung giao dịch và lưu audit."});
}
