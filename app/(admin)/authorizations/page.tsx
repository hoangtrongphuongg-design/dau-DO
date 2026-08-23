import { KeyRound } from "lucide-react";
import { sql } from "@/lib/db";
import { AuthorizationForm } from "@/components/authorization-form";
import { AuthorizationActions } from "@/components/authorization-actions";
import { formatDateTime } from "@/lib/time";

export default async function Page(){
  const employees=await sql`SELECT e.id,e.employee_no,e.full_name,u.code AS unit_code FROM employees e JOIN units u ON u.id=e.unit_id WHERE e.active=true AND u.code<>'XSC' ORDER BY u.code,e.full_name`;
  const auths=await sql`SELECT a.id,a.valid_from,a.valid_to,a.note,a.revoked_at,e.employee_no,e.full_name,hu.code AS home_unit,tu.code AS target_unit,ad.username FROM unit_authorizations a JOIN employees e ON e.id=a.employee_id JOIN units hu ON hu.id=e.unit_id JOIN units tu ON tu.id=a.unit_id LEFT JOIN admin_users ad ON ad.id=a.created_by ORDER BY a.created_at DESC LIMIT 500`;
  return <>
    <div className="page-head"><h1 className="page-title">Phân quyền XSC</h1><div className="page-subtitle">CBCNV ngoài XSC chỉ được châm dầu cho xe/đối tượng XSC trong đúng khoảng thời gian được Admin cấp quyền hỗ trợ.</div></div>
    <AuthorizationForm employees={employees.map(e=>({id:String(e.id),label:`${String(e.employee_no)} - ${String(e.full_name)} (${String(e.unit_code)})`}))}/>
    <div className="spacer"/>
    <section className="card"><div className="card-header" style={{display:"flex",gap:9,alignItems:"center"}}><span className="quick-icon"><KeyRound size={20}/></span><strong>Lịch sử cấp quyền</strong></div><div className="table-wrap"><table><thead><tr><th>CBCNV</th><th>Đơn vị gốc</th><th>Được hỗ trợ</th><th>Từ</th><th>Đến</th><th>Ghi chú</th><th>Trạng thái</th><th></th></tr></thead><tbody>
      {auths.map(a=>{const revoked=Boolean(a.revoked_at);const expired=new Date(String(a.valid_to)).getTime()<Date.now();return <tr key={String(a.id)}><td>{String(a.employee_no)}<br/><strong>{String(a.full_name)}</strong></td><td>{String(a.home_unit)}</td><td>{String(a.target_unit)}</td><td>{formatDateTime(String(a.valid_from))}</td><td>{formatDateTime(String(a.valid_to))}</td><td>{String(a.note||'-')}</td><td>{revoked?<span className="badge badge-danger">Đã thu hồi</span>:expired?<span className="badge">Đã hết hạn</span>:<span className="badge badge-ok">Còn hiệu lực</span>}</td><td>{!revoked&&!expired&&<AuthorizationActions id={String(a.id)}/>}</td></tr>})}
      {!auths.length&&<tr><td colSpan={8} style={{textAlign:'center',color:'#718095'}}>Chưa có quyền hỗ trợ nào.</td></tr>}
    </tbody></table></div></section>
  </>;
}
