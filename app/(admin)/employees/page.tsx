import { sql } from "@/lib/db";
import { EmployeeCreateForm } from "@/components/employee-create-form";
import { EmployeeList } from "@/components/employee-list";

export default async function EmployeesPage(){
  const employees=await sql`SELECT e.id,e.employee_no,e.full_name,e.job_title,e.active,u.code AS unit_code FROM employees e JOIN units u ON u.id=e.unit_id ORDER BY u.code,e.full_name`;
  const units=await sql`SELECT id,code FROM units WHERE active=true ORDER BY code`;
  return <>
    <div className="page-head"><h1 className="page-title">CBCNV</h1><div className="page-subtitle">Giữ nguyên đơn vị biên chế gốc. CBCNV ngoài XSC chỉ được châm dầu cho XSC khi có quyền hỗ trợ còn hiệu lực.</div></div>
    <EmployeeCreateForm units={units.map(u=>({id:String(u.id),code:String(u.code)}))}/>
    <div className="spacer"/>
    <EmployeeList employees={employees.map(e=>({id:String(e.id),employee_no:String(e.employee_no),full_name:String(e.full_name),job_title:e.job_title?String(e.job_title):"",unit_code:String(e.unit_code),active:Boolean(e.active)}))}/>
  </>;
}
