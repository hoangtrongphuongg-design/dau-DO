import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { audit } from "@/lib/audit";
import { parseVietnamDateTimeLocal } from "@/lib/time";

const idSchema=z.string().uuid();
const schema=z.object({
  consumer_id:z.string().uuid(), employee_no:z.string().trim().min(1).max(20), liters:z.union([z.string(),z.number()]),
  occurred_at:z.string().min(1), work_area:z.string().trim().max(120).optional().default(""), note:z.string().trim().max(500).optional().default(""),
  reason:z.string().trim().min(3).max(500)
});
function litersValue(v:unknown){const n=Number(String(v).replace(",","."));return Number.isFinite(n)&&n>0?Math.round(n*100)/100:null;}

export async function PATCH(req:Request,{params}:{params:Promise<{id:string}>}){
  const admin=await getAdmin(); if(!admin)return NextResponse.json({error:"Chưa đăng nhập"},{status:401});
  const {id}=await params; if(!idSchema.safeParse(id).success)return NextResponse.json({error:"Mã giao dịch không hợp lệ"},{status:400});
  let b:z.infer<typeof schema>;
  try{b=schema.parse(await req.json());}catch{return NextResponse.json({error:"Dữ liệu chưa hợp lệ"},{status:400});}
  const liters=litersValue(b.liters);if(!liters)return NextResponse.json({error:"Số lít phải lớn hơn 0"},{status:400});
  const occurred=parseVietnamDateTimeLocal(b.occurred_at);if(!occurred)return NextResponse.json({error:"Ngày giờ chưa hợp lệ"},{status:400});
  const current=await sql`
    SELECT
      t.id,t.consumer_id,t.receiver_employee_id,t.receiver_home_unit_id,t.consumer_owner_unit_id,t.liters,t.work_area,t.note,t.occurred_at,t.entry_method,
      CASE WHEN latest.action='void' THEN 0::numeric WHEN latest.action='correct' THEN latest.corrected_liters ELSE t.liters END AS effective_liters,
      COALESCE(latest.action,'original') AS effective_status,
      e.employee_no,c.name AS consumer_name
    FROM fuel_transactions t
    LEFT JOIN LATERAL (
      SELECT a.action,a.corrected_liters,a.reason,a.created_at
      FROM fuel_transaction_adjustments a
      WHERE a.transaction_id=t.id
      ORDER BY a.created_at DESC,a.id DESC
      LIMIT 1
    ) latest ON true
    JOIN employees e ON e.id=t.receiver_employee_id
    JOIN fuel_consumers c ON c.id=t.consumer_id
    WHERE t.id=${id}::uuid LIMIT 1`;
  if(!current.length)return NextResponse.json({error:"Không tìm thấy giao dịch"},{status:404});
  const before=current[0]; if(String(before.effective_status)==="void")return NextResponse.json({error:"Giao dịch đã hủy, không thể chỉnh sửa"},{status:400});

  const [employees,consumers,xsc]=await Promise.all([
    sql`SELECT e.id,e.unit_id,u.code AS home_unit FROM employees e JOIN units u ON u.id=e.unit_id WHERE e.employee_no=${b.employee_no} AND e.active=true LIMIT 1`,
    sql`SELECT id,owner_unit_id,requires_work_area,name FROM fuel_consumers WHERE id=${b.consumer_id}::uuid AND active=true LIMIT 1`,
    sql`SELECT id FROM units WHERE code='XSC' AND active=true LIMIT 1`
  ]);
  if(!employees.length)return NextResponse.json({error:"Không tìm thấy CBCNV đang hoạt động"},{status:404});
  if(!consumers.length)return NextResponse.json({error:"Không tìm thấy thiết bị/đối tượng"},{status:404});
  if(!xsc.length)return NextResponse.json({error:"Không tìm thấy XSC"},{status:500});
  const employee=employees[0],consumer=consumers[0],xscId=String(xsc[0].id);
  if(String(consumer.owner_unit_id)!==xscId)return NextResponse.json({error:"V1 chỉ chỉnh sửa giao dịch của XSC"},{status:400});
  if(Boolean(consumer.requires_work_area)&&!b.work_area)return NextResponse.json({error:"Bắt buộc nhập khu vực sử dụng"},{status:400});
  if(String(employee.unit_id)!==xscId){const auth=await sql`SELECT id FROM unit_authorizations WHERE employee_id=${String(employee.id)}::uuid AND unit_id=${xscId}::uuid AND revoked_at IS NULL AND valid_from<=${occurred}::timestamptz AND valid_to>=${occurred}::timestamptz LIMIT 1`;if(!auth.length)return NextResponse.json({error:"CBCNV ngoài XSC không có quyền XSC tại thời điểm giao dịch"},{status:403});}

  await sql`UPDATE fuel_transactions SET consumer_id=${b.consumer_id}::uuid,receiver_employee_id=${String(employee.id)}::uuid,receiver_home_unit_id=${String(employee.unit_id)}::uuid,consumer_owner_unit_id=${String(consumer.owner_unit_id)}::uuid,work_area=${b.work_area||null},note=${b.note||null},occurred_at=${occurred}::timestamptz WHERE id=${id}::uuid`;
  if(Math.abs(Number(before.effective_liters)-liters)>0.0001){
    await sql`INSERT INTO fuel_transaction_adjustments(transaction_id,action,corrected_liters,reason,created_by) VALUES(${id}::uuid,'correct',${liters},${b.reason},${admin.id}::uuid)`;
  }
  const after={consumer_id:b.consumer_id,consumer_name:String(consumer.name),employee_no:b.employee_no,receiver_employee_id:String(employee.id),liters,work_area:b.work_area||null,note:b.note||null,occurred_at:occurred};
  await audit({actorType:"admin",actorId:admin.id,action:"fuel_transaction_updated",entityType:"fuel_transaction",entityId:id,metadata:{reason:b.reason,before:{consumer_id:String(before.consumer_id),consumer_name:String(before.consumer_name),employee_no:String(before.employee_no),receiver_employee_id:String(before.receiver_employee_id),liters:Number(before.effective_liters),work_area:before.work_area||null,note:before.note||null,occurred_at:String(before.occurred_at)},after}});
  return NextResponse.json({ok:true,message:"Đã cập nhật giao dịch và lưu audit."});
}
