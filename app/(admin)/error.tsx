"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function AdminError({error,reset}:{error:Error & {digest?:string};reset:()=>void}){
  useEffect(()=>{console.error("[admin:error-boundary]",error);},[error]);
  return <div className="card card-body" style={{maxWidth:720,margin:"36px auto",textAlign:"center"}}>
    <div style={{width:58,height:58,borderRadius:18,margin:"0 auto 14px",display:"grid",placeItems:"center",background:"#fff3e8",color:"#c45b00"}}><AlertTriangle size={30}/></div>
    <h1 className="page-title" style={{fontSize:24}}>Không thể tải dữ liệu</h1>
    <p className="page-subtitle" style={{maxWidth:560,margin:"0 auto"}}>Hệ thống gặp lỗi khi đọc dữ liệu trang này. Không có thao tác ghi dữ liệu nào được thực hiện bởi màn hình lỗi này.</p>
    {error.digest?<div style={{fontSize:12,color:"#718095",marginTop:10}}>Mã lỗi: {error.digest}</div>:null}
    <div className="actions" style={{justifyContent:"center",marginTop:20}}><button className="btn btn-primary" type="button" onClick={reset}><RotateCcw size={17}/>Thử tải lại</button></div>
  </div>;
}
