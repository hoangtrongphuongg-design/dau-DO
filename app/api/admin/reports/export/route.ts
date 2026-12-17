import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { formatDateTimeLocalInput } from "@/lib/time";

// Ngày (theo giờ VN) dạng Date UTC 00:00 để Excel hiểu là kiểu ngày thật, sort/lọc được
function excelDate(value:unknown){
  const [y,m,d]=formatDateTimeLocalInput(String(value)).slice(0,10).split("-").map(Number);
  return new Date(Date.UTC(y,m-1,d));
}

function safeExcelText(value:unknown){
  const text=String(value??"");
  return /^[\s\t\r\n]*[=+\-@]/.test(text)?`'${text}`:text;
}

export async function GET(req:Request){
  const admin=await getAdmin();
  if(!admin)return NextResponse.json({error:"Chưa đăng nhập"},{status:401});
  const u=new URL(req.url);
  const rawFrom=u.searchParams.get("from")||"";
  const rawTo=u.searchParams.get("to")||"";
  const rawConsumer=u.searchParams.get("consumer")||"";
  if(rawFrom&&!/^\d{4}-\d{2}-\d{2}$/.test(rawFrom))return NextResponse.json({error:"Từ ngày không hợp lệ"},{status:400});
  if(rawTo&&!/^\d{4}-\d{2}-\d{2}$/.test(rawTo))return NextResponse.json({error:"Đến ngày không hợp lệ"},{status:400});
  if(rawConsumer&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(rawConsumer))return NextResponse.json({error:"Mã đối tượng không hợp lệ"},{status:400});
  const from=rawFrom||null;
  const to=rawTo||null;
  const consumer=rawConsumer||null;
  const unit=u.searchParams.get("unit")?.trim().toUpperCase()||"";

  const rows=await sql`
    SELECT
      t.occurred_at,s.name AS source_name,e.employee_no,e.full_name,hu.code AS home_unit,c.name AS consumer_name,ou.code AS owner_unit,
      t.work_area,t.liters,
      CASE WHEN latest.action='void' THEN 0::numeric WHEN latest.action='correct' THEN latest.corrected_liters ELSE t.liters END AS effective_liters,
      COALESCE(latest.action,'original') AS effective_status,
      t.entry_method,t.manual_reason,t.note,latest.reason AS latest_adjustment_reason,
      COALESCE((
        SELECT p.price_per_liter FROM monthly_fuel_prices p
        WHERE p.unit_id=t.consumer_owner_unit_id
          AND p.effective_month<=date_trunc('month',t.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
        ORDER BY p.effective_month DESC LIMIT 1
      ),0) AS price_per_liter
    FROM fuel_transactions t
    LEFT JOIN LATERAL (
      SELECT a.action,a.corrected_liters,a.reason,a.created_at
      FROM fuel_transaction_adjustments a
      WHERE a.transaction_id=t.id
      ORDER BY a.created_at DESC,a.id DESC
      LIMIT 1
    ) latest ON true
    JOIN fuel_sources s ON s.id=t.source_id
    JOIN employees e ON e.id=t.receiver_employee_id
    JOIN units hu ON hu.id=t.receiver_home_unit_id
    JOIN units ou ON ou.id=t.consumer_owner_unit_id
    JOIN fuel_consumers c ON c.id=t.consumer_id
    WHERE (${from}::date IS NULL OR (t.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date>=${from}::date)
      AND (${to}::date IS NULL OR (t.occurred_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date<=${to}::date)
      AND (${consumer}::uuid IS NULL OR c.id=${consumer}::uuid)
      AND (${unit}='' OR hu.code=${unit})
    ORDER BY t.occurred_at DESC,t.created_at DESC`;

  const wb=new ExcelJS.Workbook();
  wb.creator="DẦU XSC";
  const ws=wb.addWorksheet("Giao dịch dầu");
  ws.columns=[
    {header:"STT",key:"stt",width:7},{header:"Ngày",key:"time",width:13},{header:"Nguồn dầu",key:"source",width:24},
    {header:"SDB",key:"sdb",width:10},{header:"Họ tên",key:"name",width:26},{header:"Đơn vị gốc",key:"home",width:12},
    {header:"Đối tượng sử dụng",key:"consumer",width:34},{header:"Đơn vị chủ quản",key:"owner",width:16},{header:"Khu vực",key:"area",width:16},
    {header:"Số lít gốc",key:"original",width:14},{header:"Số lít hiệu lực",key:"effective",width:16},{header:"Đơn giá (đ/L)",key:"price",width:16},
    {header:"Chi phí (đ)",key:"cost",width:18},{header:"Nguồn nhập",key:"entry",width:16},{header:"Trạng thái",key:"status",width:14},
    {header:"Ghi chú",key:"note",width:30},{header:"Lý do bổ sung",key:"manualReason",width:32},{header:"Lý do điều chỉnh",key:"reason",width:36}
  ];
  rows.forEach((r,i)=>{
    const price=Number(r.price_per_liter||0),effective=Number(r.effective_liters||0);
    ws.addRow({
      stt:i+1,time:excelDate(r.occurred_at),source:safeExcelText(r.source_name),sdb:safeExcelText(r.employee_no),name:safeExcelText(r.full_name),
      home:safeExcelText(r.home_unit),consumer:safeExcelText(r.consumer_name),owner:safeExcelText(r.owner_unit),area:safeExcelText(r.work_area||""),
      original:Number(r.liters),effective,price:price||"",cost:price?effective*price:"",entry:String(r.entry_method)==="admin_manual"?(/cập nhật lịch sử bởi admin/i.test(String(r.manual_reason||""))?"Lịch sử":"Admin bổ sung"):"Quét QR",
      status:safeExcelText(r.effective_status),note:safeExcelText(r.note||""),manualReason:safeExcelText(r.manual_reason||""),reason:safeExcelText(r.latest_adjustment_reason||"")
    });
  });
  ws.getRow(1).font={bold:true};
  ws.views=[{state:"frozen",ySplit:1}];
  ws.autoFilter={from:"A1",to:"R1"};
  ws.getColumn("time").numFmt="dd/mm/yyyy";
  ws.getColumn("price").numFmt="#,##0.00";
  ws.getColumn("cost").numFmt="#,##0.00";
  const buffer=await wb.xlsx.writeBuffer();
  const bytes=new Uint8Array(buffer);
  const stamp=new Date().toISOString().slice(0,10);
  return new NextResponse(bytes,{headers:{"content-type":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","content-disposition":`attachment; filename="DAU-XSC-${stamp}.xlsx"`,"cache-control":"no-store"}});
}
