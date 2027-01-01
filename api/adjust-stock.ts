import { neon } from "@neondatabase/serverless";
import { createRemoteJWKSet, jwtVerify } from "jose";
const jwksUrl=process.env.NEON_AUTH_JWKS_URL,issuer=process.env.NEON_AUTH_ISSUER,databaseUrl=process.env.DATABASE_URL;
const jwks=jwksUrl?createRemoteJWKSet(new URL(jwksUrl)):null;
export default async function handler(req:any,res:any){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"Method not allowed."});}
 const h=req.headers.authorization,token=typeof h==="string"&&h.startsWith("Bearer ")?h.slice(7):"";
 if(!token)return res.status(401).json({error:"Authentication required."});
 if(!jwks||!issuer||!databaseUrl)return res.status(503).json({error:"Service is not configured."});
 let userId:string;try{const v=await jwtVerify(token,jwks,{issuer});if(typeof v.payload.sub!=="string"||!v.payload.sub)throw 0;userId=v.payload.sub;}catch{return res.status(401).json({error:"Session is invalid or expired."});}
 const body=req.body&&typeof req.body==="object"?req.body:{},branchId=typeof body.branch_id==="string"?body.branch_id:"",productId=typeof body.product_id==="string"?body.product_id:"",delta=Number(body.quantity_delta),reason=typeof body.reason==="string"?body.reason.trim().slice(0,80):"";
 if(!/^[0-9a-f-]{36}$/i.test(branchId)||!/^[0-9a-f-]{36}$/i.test(productId)||!Number.isFinite(delta)||delta===0||Math.abs(delta)>1000000||reason.length<3)return res.status(400).json({error:"Choose a branch, product, non-zero quantity adjustment and a reason."});
 try{
  const selectedWorkspaceId=typeof request.headers["x-workspace-id"]==="string"?request.headers["x-workspace-id"]:"";if(!selectedWorkspaceId)return res.status(400).json({error:"Select an active workspace."});
  const sql=neon(databaseUrl),m=await sql`SELECT organisation_id,role FROM public.memberships WHERE auth_user_id=${userId} AND organisation_id=${selectedWorkspaceId} LIMIT 2`;
  if(m.length!==1)return res.status(m.length?409:403).json({error:m.length?"Select a workspace before adjusting stock.":"Workspace membership required."});
  if(!["owner","manager","stock_controller"].includes(m[0].role))return res.status(403).json({error:"Your role cannot adjust inventory."});
  const rows=await sql`WITH branch_lock AS MATERIALIZED (SELECT id FROM public.branches WHERE id=${branchId} AND organisation_id=${m[0].organisation_id} AND is_active=true FOR UPDATE), product AS (SELECT p.id FROM public.products p CROSS JOIN branch_lock b WHERE p.id=${productId} AND p.organisation_id=${m[0].organisation_id} AND p.is_active=true), balance AS (SELECT COALESCE(SUM(sm.quantity_delta),0) AS available FROM public.stock_movements sm CROSS JOIN branch_lock b WHERE sm.branch_id=b.id AND sm.product_id=${productId}), inserted AS (INSERT INTO public.stock_movements(organisation_id,branch_id,product_id,quantity_delta,reason,reference) SELECT ${m[0].organisation_id},b.id,p.id,${delta},${reason},'manual-adjustment' FROM branch_lock b CROSS JOIN product p CROSS JOIN balance x WHERE x.available+${delta}>=0 RETURNING id,branch_id,product_id,quantity_delta,reason,reference) SELECT * FROM inserted`;
  if(!rows.length)return res.status(409).json({error:"Stock adjustment rejected. Check that the branch and product belong to this workspace and that stock will not become negative."});
  return res.status(201).json({movement:rows[0]});
 }catch{return res.status(503).json({error:"The stock adjustment could not be recorded. Please try again."});}
}