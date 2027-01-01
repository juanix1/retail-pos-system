import { neon } from "@neondatabase/serverless";
import { createRemoteJWKSet, jwtVerify } from "jose";
const jwksUrl=process.env.NEON_AUTH_JWKS_URL,issuer=process.env.NEON_AUTH_ISSUER,databaseUrl=process.env.DATABASE_URL;
const jwks=jwksUrl?createRemoteJWKSet(new URL(jwksUrl)):null;
export default async function handler(req:any,res:any){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"Method not allowed."});}
 const h=req.headers.authorization,token=typeof h==="string"&&h.startsWith("Bearer ")?h.slice(7):"";
 if(!token)return res.status(401).json({error:"Authentication required."});
 if(!jwks||!issuer||!databaseUrl)return res.status(503).json({error:"Service is not configured."});
 let userId:string;try{const v=await jwtVerify(token,jwks,{issuer});if(typeof v.payload.sub!=="string"||!v.payload.sub)throw 0;userId=v.payload.sub;}catch{return res.status(401).json({error:"Session is invalid or expired."});}
 const saleId=typeof req.query?.sale_id==="string"?req.query.sale_id:"";
 if(!/^[0-9a-f-]{36}$/i.test(saleId))return res.status(400).json({error:"Choose a valid sale."});
 try{
  const selectedWorkspaceId=typeof request.headers["x-workspace-id"]==="string"?request.headers["x-workspace-id"]:"";if(!selectedWorkspaceId)return res.status(400).json({error:"Select an active workspace."});
  const sql=neon(databaseUrl),m=await sql`SELECT organisation_id FROM public.memberships WHERE auth_user_id=${userId} AND organisation_id=${selectedWorkspaceId} LIMIT 2`;
  if(m.length!==1)return res.status(m.length?409:403).json({error:m.length?"Select an organisation before viewing receipts.":"Workspace membership required."});
  const sales=await sql`SELECT s.id,s.receipt_number,s.status,s.subtotal::text,s.tax_total::text,s.total::text,s.created_at::text,b.name AS branch_name FROM public.sales s JOIN public.branches b ON b.id=s.branch_id WHERE s.id=${saleId} AND s.organisation_id=${m[0].organisation_id}`;
  if(!sales.length)return res.status(404).json({error:"Sale not found in this workspace."});
  const [lines,payments]=await Promise.all([
   sql`SELECT description,quantity::text,unit_price::text,line_total::text FROM public.sale_items WHERE sale_id=${saleId} ORDER BY id`,
   sql`SELECT method,amount::text,status,provider_reference,created_at::text FROM public.payment_records WHERE sale_id=${saleId} ORDER BY created_at`
  ]);
  return res.status(200).json({receipt:{...sales[0],lines,payments}});
 }catch{return res.status(503).json({error:"Sale receipt could not be loaded."});}
}