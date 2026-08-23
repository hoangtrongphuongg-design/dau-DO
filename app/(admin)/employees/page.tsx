import { Users } from "lucide-react";
import { sql } from "@/lib/db";
import { EmployeeCreateForm } from "@/components/employee-create-form";
import { EmployeeActions } from "@/components/employee-actions";

export default async function EmployeesPage(){
  const employees=await sql`SELECT e.id,e.employee_no,e.full_name,e.job_title,e.active,u.code AS unit_code FROM employees e JOIN units u ON u.id=e.unit_id ORDER BY u.code,e.full_name`;
  const units=await sql`SELECT id,code FROM units WHERE active=true ORDER BY code`;
  return <>
    <div className="page-head"><h1 className="page-title">CBCNV</h1><div className="page-subtitle">Giữ nguyên đơn vị biên chế gốc. CBCNV ngoài XSC chỉ được châm dầu cho XSC khi có quyền hỗ trợ còn hiệu lực.</div></div>
    <EmployeeCreateForm units={units.map(u=>({id:String(u.id),code:String(u.code)}))}/>
    <div className="spacer"/>
    <section className="card">
      <div className="card-header" style={{display:"flex",gap:9,alignItems:"center"}}><span className="quick-icon"><Users size={20}/></span><strong>Danh sách CBCNV ({employees.length})</strong></div>
      <div className="table-wrap"><table><thead><tr><th>SDB</th><th>Họ tên</th><th>Đơn vị gốc</th><th>Chức danh</th><th>Trạng thái</th><th></th></tr></thead><tbody>
        {employees.map(e=><tr key={String(e.id)}><td><strong>{String(e.employee_no)}</strong></td><td>{String(e.full_name)}</td><td>{String(e.unit_code)}</td><td>{String(e.job_title||'-')}</td><td>{e.active?<span className="badge badge-ok">Đang dùng</span>:<span className="badge badge-danger">Đã khóa</span>}</td><td><EmployeeActions id={String(e.id)} active={Boolean(e.active)}/></td></tr>)}
      </tbody></table></div>
    </section>
  </>;
}
