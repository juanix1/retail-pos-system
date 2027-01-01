import { neon } from "@neondatabase/serverless";
import { createRemoteJWKSet, jwtVerify } from "jose";
const jwksUrl=process.env.NEON_AUTH_JWKS_URL,issuer=process.env.NEON_AUTH_ISSUER,databaseUrl=process.env.DATABASE_URL;
const jwks=jwksUrl?createRemoteJWKSet(new URL(jwksUrl)):null;
const clean=(v:unknown,min=1,max=200)=>typeof v==="string"&&v.trim().length>=min&&v.trim().length<=max?v.trim():null;
export default async function handler(req:any,res:any){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).json({error:"Method not allowed."});}
 const h=req.headers.authorization,token=typeof h==="string"&&h.startsWith("Bearer ")?h.slice(7):"";
 if(!token)return res.status(401).json({error:"Authentication required."});
 if(!jwks||!issuer||!databaseUrl)return res.status(503).json({error:"Service is not configured."});
 let userId:string;try{const v=await jwtVerify(token,jwks,{issuer});if(typeof v.payload.sub!=="string"||!v.payload.sub)throw 0;userId=v.payload.sub;}catch{return res.status(401).json({error:"Session is invalid or expired."});}
 const body=req.body&&typeof req.body==="object"?req.body:{};
 try{
  const selectedWorkspaceId=typeof request.headers["x-workspace-id"]==="string"?request.headers["x-workspace-id"]:"";if(!selectedWorkspaceId)return res.status(400).json({error:"Select an active workspace."});
  const sql=neon(databaseUrl),memberships=await sql`SELECT organisation_id AS scope_id,role FROM public.memberships WHERE auth_user_id=${userId} AND organisation_id=${selectedWorkspaceId} LIMIT 2`;
  if(memberships.length!==1)return res.status(memberships.length?409:403).json({error:memberships.length?"Select a branch/workspace before checkout.":"Workspace membership required."});
  if(!["owner","manager","cashier"].includes(memberships[0].role))return res.status(403).json({error:"Your workspace role cannot perform this operation."});
  const scopeId=memberships[0].scope_id,branchId=clean(body.branch_id,36,36),items=Array.isArray(body.items)?body.items:[];
  if(!branchId||items.length<1||items.length>100)return res.status(400).json({error:"Choose a branch and add between 1 and 100 sale items."});
  const raw=items.map((x:any)=>({product_id:clean(x?.product_id,36,36),quantity:Number(x?.quantity)}));
  if(raw.some(x=>!x.product_id||!Number.isFinite(x.quantity)||x.quantity<=0||x.quantity>100000))return res.status(400).json({error:"Every item needs a valid product and positive quantity."});
  const combined=new Map<string,number>();for(const x of raw)combined.set(x.product_id,(combined.get(x.product_id)||0)+x.quantity);
  const normalised=[...combined].map(([product_id,quantity])=>({product_id,quantity}));
  const receipt="R-"+Date.now().toString(36).toUpperCase()+"-"+crypto.randomUUID().slice(0,6).toUpperCase();
  const rows=await sql`WITH branch_lock AS MATERIALIZED (SELECT id FROM public.branches WHERE id=${branchId} AND organisation_id=${scopeId} AND is_active=true FOR UPDATE),requested AS (SELECT * FROM jsonb_to_recordset(${JSON.stringify(normalised)}::jsonb) AS x(product_id uuid,quantity numeric)),matched AS (SELECT p.id,p.name,p.selling_price,r.quantity,COALESCE(SUM(sm.quantity_delta),0) AS stock FROM requested r JOIN public.products p ON p.id=r.product_id AND p.organisation_id=${scopeId} AND p.is_active=true CROSS JOIN branch_lock b LEFT JOIN public.stock_movements sm ON sm.product_id=p.id AND sm.branch_id=b.id GROUP BY p.id,p.name,p.selling_price,r.quantity),sale AS (INSERT INTO public.sales(organisation_id,branch_id,receipt_number,status,subtotal,tax_total,total) SELECT ${scopeId},${branchId},${receipt},'completed',SUM(m.selling_price*m.quantity),0,SUM(m.selling_price*m.quantity) FROM matched m WHERE m.stock>=m.quantity HAVING COUNT(*)=(SELECT COUNT(*) FROM requested) AND COUNT(*)=(SELECT COUNT(*) FROM matched) RETURNING id,receipt_number,total),lines AS (INSERT INTO public.sale_items(sale_id,product_id,description,quantity,unit_price,line_total) SELECT s.id,m.id,m.name,m.quantity,m.selling_price,m.quantity*m.selling_price FROM sale s CROSS JOIN matched m RETURNING id),payments AS (INSERT INTO public.payment_records(sale_id,method,amount,status) SELECT id,'cash',total,'confirmed' FROM sale RETURNING id),movements AS (INSERT INTO public.stock_movements(organisation_id,branch_id,product_id,quantity_delta,reason,reference) SELECT ${scopeId},${branchId},m.id,-m.quantity,'sale',${receipt} FROM sale s CROSS JOIN matched m RETURNING id) SELECT id,receipt_number,total FROM sale`;
  if(!rows.length)return res.status(409).json({error:"Checkout stopped: a product is unavailable or there is not enough stock at this branch."});
  return res.status(201).json({sale:rows[0]});
 }catch{return res.status(503).json({error:"The sale could not be completed. Please check the stock and try again."});}
}