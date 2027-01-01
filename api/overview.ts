import { neon } from "@neondatabase/serverless";
import { createRemoteJWKSet, jwtVerify } from "jose";

const jwksUrl = process.env.NEON_AUTH_JWKS_URL;
const issuer = process.env.NEON_AUTH_ISSUER;
const databaseUrl = process.env.DATABASE_URL;
const jwks = jwksUrl ? createRemoteJWKSet(new URL(jwksUrl)) : null;

export default async function handler(request: any, response: any) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "Method not allowed." });
  }
  const authorization = request.headers.authorization;
  const token = typeof authorization === "string" && authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return response.status(401).json({ error: "Authentication required." });
  if (!jwks || !issuer || !databaseUrl) return response.status(503).json({ error: "Overview is not configured." });
  let userId: string;
  try {
    const verified = await jwtVerify(token, jwks, { issuer });
    if (typeof verified.payload.sub !== "string" || !verified.payload.sub) return response.status(401).json({ error: "Invalid session identity." });
    userId = verified.payload.sub;
  } catch {
    return response.status(401).json({ error: "Session is invalid or expired." });
  }
  const selectedWorkspaceId = typeof request.headers["x-workspace-id"] === "string" ? request.headers["x-workspace-id"] : "";
  if (!selectedWorkspaceId) return response.status(400).json({ error: "Select an active workspace." });
  try {
    const sql = neon(databaseUrl);
    const memberships = await sql`SELECT organisation_id AS scope_id FROM public.memberships WHERE auth_user_id = ${userId} AND organisation_id = ${selectedWorkspaceId} LIMIT 2`;
    if (memberships.length !== 1) return response.status(403).json({ error: "The selected workspace is not available to this account." });
    const scopeId = memberships[0].scope_id;
    const [products, sales, recent] = await Promise.all([
      sql`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE is_active)::int AS active FROM public.products WHERE organisation_id = ${scopeId}`,
      sql`SELECT COUNT(*) FILTER (WHERE created_at >= date_trunc('day', now()) AND status = 'completed')::int AS today_count, COALESCE(SUM(total) FILTER (WHERE created_at >= date_trunc('day', now()) AND status = 'completed'),0)::text AS today_total FROM public.sales WHERE organisation_id = ${scopeId}`,
      sql`SELECT receipt_number AS ref, status, total::text AS value, created_at FROM public.sales WHERE organisation_id = ${scopeId} ORDER BY created_at DESC LIMIT 6`
    ]);
        const recentSales = await sql`SELECT s.id,s.receipt_number,s.status,s.total::text,b.name AS branch_name,s.created_at::text FROM public.sales s JOIN public.branches b ON b.id=s.branch_id WHERE s.organisation_id=${scopeId} ORDER BY s.created_at DESC LIMIT 50`;
    const options = await Promise.all([
      sql`SELECT id, name, code FROM public.branches WHERE organisation_id = ${scopeId} AND is_active = true ORDER BY name LIMIT 100`,
      sql`SELECT id, sku, name, barcode, selling_price FROM public.products WHERE organisation_id = ${scopeId} AND is_active = true ORDER BY name LIMIT 200`
    ]);
    return response.status(200).json({ metrics: [["Active products", String(products[0].active), products[0].total+" products in catalogue"], ["Sales today", String(sales[0].today_count), "Completed receipts only"], ["Revenue today", "KES "+Number(sales[0].today_total).toLocaleString("en-KE"), "Completed sales only"]], records: recent.map((r:any)=>[r.ref, new Date(r.created_at).toLocaleString("en-KE"), "KES "+Number(r.value).toLocaleString("en-KE"), r.status]) , branches: options[0], products: options[1], recentSales});
  } catch {
    return response.status(503).json({ error: "Workspace overview could not be loaded." });
  }
}
