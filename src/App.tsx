import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import { authClient } from "./auth";
import { product } from "./product";

export default function App(){
 const {data:session,isPending}=authClient.useSession();
 const [workspaceLoading,setWorkspaceLoading]=useState(true);
 const [workspaces,setWorkspaces]=useState<{scope_id:string;workspace_name:string;role:string}[]>([]);
 const [selectedWorkspaceId,setSelectedWorkspaceId]=useState("");
 const [workspaceAccess,setWorkspaceAccess]=useState(false);
 const [workspaceMessage,setWorkspaceMessage]=useState("Checking your workspace access…");
 const [workspaceName,setWorkspaceName]=useState("");
 const [fullName,setFullName]=useState("");
 const [mode,setMode]=useState<"signin"|"signup">("signin");
 const [workspaceBusy,setWorkspaceBusy]=useState(false);
 const [overview,setOverview]=useState<{metrics:string[][];records:string[][];branches?:{id:string;name:string;code:string}[];products?:{id:string;sku:string;name:string;barcode:string|null;selling_price:string|number}[];recentSales?:{id:string;receipt_number:string;status:string;total:string;branch_name:string;created_at:string}[]}|null>(null);
 const [overviewStatus,setOverviewStatus]=useState<"loading"|"ready"|"error">("loading");
 const [createBusy,setCreateBusy]=useState(false);
 const [createMessage,setCreateMessage]=useState("");
 const [saleReceipt,setSaleReceipt]=useState<any>(null);
 const [barcodeInput,setBarcodeInput]=useState("");
 const [selectedProductId,setSelectedProductId]=useState("");
 useEffect(()=>{
  let cancelled=false;
  async function checkWorkspace(){
   setWorkspaceLoading(true);setWorkspaceAccess(false);
   if(!session?.user){setWorkspaceLoading(false);setWorkspaceAccess(false);return;}
   try{
    const tokenResult=await authClient.token();
    const token=tokenResult.data?.token;
    if(!token)throw new Error("Could not verify your secure session. Please sign in again.");
    const result=await fetch("/api/me",{headers:{Authorization:"Bearer "+token,"x-workspace-id":selectedWorkspaceId}});
    const body=await result.json();
    if(!result.ok)throw new Error(body.error||"Workspace access is unavailable.");
    if(!cancelled){const available=Array.isArray(body.memberships)?body.memberships.filter((m:any)=>typeof m.scope_id==="string"&&typeof m.workspace_name==="string"):[];setWorkspaces(available);const saved=window.localStorage.getItem("active-workspace");const selected=available.find((m:any)=>m.scope_id===saved)?.scope_id??(available.length===1?available[0].scope_id:"");setSelectedWorkspaceId(selected);setWorkspaceAccess(Boolean(selected));setWorkspaceMessage(available.length>1&&!selected?"Select the workplace you want to open.":"Workspace access verified.");}
   }catch(error){
    if(!cancelled){setWorkspaceAccess(false);setWorkspaceMessage(error instanceof Error?error.message:"Unable to verify workspace access.");}
   }finally{if(!cancelled)setWorkspaceLoading(false);}
  }
  checkWorkspace();
  return ()=>{cancelled=true;};
 },[session?.user?.id]);
 useEffect(()=>{
  let cancelled=false;
  if(!session?.user||!workspaceAccess){setOverview(null);setOverviewStatus("loading");return;}
  setOverviewStatus("loading");
  async function loadOverview(){
   try{
    const tokenResult=await authClient.token();
    const token=tokenResult.data?.token;
    if(!token)throw new Error("Secure session unavailable.");
    const result=await fetch("/api/overview",{headers:{Authorization:"Bearer "+token,"x-workspace-id":selectedWorkspaceId}});
    const body=await result.json();
    if(!result.ok)throw new Error(body.error||"Live workspace data is unavailable.");
    if(!cancelled){setOverview({metrics:Array.isArray(body.metrics)?body.metrics:[],records:Array.isArray(body.records)?body.records:[],branches:Array.isArray(body.branches)?body.branches:[],products:Array.isArray(body.products)?body.products:[],recentSales:Array.isArray(body.recentSales)?body.recentSales:[]});setOverviewStatus("ready");}
   }catch{
    if(!cancelled){setOverview(null);setOverviewStatus("error");}
   }
  }
  loadOverview();
  return ()=>{cancelled=true;};
 },[workspaceAccess,selectedWorkspaceId,session?.user?.id]);
 function selectWorkspace(id:string){setSelectedWorkspaceId(id);if(id)window.localStorage.setItem("active-workspace",id);else window.localStorage.removeItem("active-workspace");setWorkspaceAccess(Boolean(id));setWorkspaceMessage(id?"Workspace access verified.":"Choose a workplace to continue.");}
 async function createRecord(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  const form=e.currentTarget;
  setCreateBusy(true);setCreateMessage("");
  try{
   const tokenResult=await authClient.token();
   const token=tokenResult.data?.token;
   if(!token)throw new Error("Your secure session has expired. Sign in again.");
   const payload:any=Object.fromEntries(new FormData(form).entries());
   let endpoint="/api/create-record";
   if(payload.kind==="sale"){endpoint="/api/create-sale";payload.items=[{product_id:payload.product_id,quantity:Number(payload.quantity)}];}
   else if(payload.kind==="order"){endpoint="/api/create-order";payload.items=[{menu_item_id:payload.menu_item_id,quantity:Number(payload.quantity)}];}
   else if(payload.kind==="sales_order"){endpoint="/api/create-sales-order";payload.items=[{product_id:payload.product_id,quantity:Number(payload.quantity),unit:payload.unit,unit_price:Number(payload.unit_price)}];}
   else if(payload.kind==="assign")endpoint="/api/assign-conversation";
   else if(payload.kind==="document")endpoint="/api/create-document";
   else if(payload.kind==="task")endpoint="/api/create-task";
   else if(payload.kind==="journal")endpoint="/api/create-journal";
   else if(payload.kind==="leave")endpoint="/api/create-leave-request";
   else if(payload.kind==="adjust_stock"){endpoint="/api/adjust-stock";payload.quantity_delta=Number(payload.quantity_delta);}
   const result=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token,"x-workspace-id":selectedWorkspaceId},body:JSON.stringify(payload)});
   const body=await result.json();
   if(!result.ok)throw new Error(body.error||"The record could not be saved.");
   form.reset();
   if(payload.kind==="sale"){setBarcodeInput("");setSelectedProductId("");}
   setCreateMessage("Saved successfully.");
   try{
    const freshToken=await authClient.token();
    const refreshed=await fetch("/api/overview",{headers:{Authorization:"Bearer "+freshToken.data?.token,"x-workspace-id":selectedWorkspaceId}});
    if(refreshed.ok){const data=await refreshed.json();setOverview({metrics:Array.isArray(data.metrics)?data.metrics:[],records:Array.isArray(data.records)?data.records:[],branches:Array.isArray(data.branches)?data.branches:[],products:Array.isArray(data.products)?data.products:[],recentSales:Array.isArray(data.recentSales)?data.recentSales:[]});setOverviewStatus("ready");}
   }catch{}
  }catch(error){setCreateMessage(error instanceof Error?error.message:"The record could not be saved.");}
  finally{setCreateBusy(false);}
 }
 async function loadSaleReceipt(id:string){setCreateBusy(true);setCreateMessage("");try{const t=await authClient.token();if(!t.data?.token)throw new Error("Your secure session has expired.");const r=await fetch("/api/sale-receipt?sale_id="+encodeURIComponent(id),{headers:{Authorization:"Bearer "+t.data.token,"x-workspace-id":selectedWorkspaceId}});const b=await r.json();if(!r.ok)throw new Error(b.error||"Receipt could not be loaded.");setSaleReceipt(b.receipt);}catch(e){setCreateMessage(e instanceof Error?e.message:"Receipt could not be loaded.");}finally{setCreateBusy(false);}}
 function handleBarcodeKey(e:KeyboardEvent<HTMLInputElement>){if(e.key!=="Enter")return;e.preventDefault();const value=barcodeInput.trim();const found=(overview?.products??[]).find(p=>p.barcode===value||p.sku.toLowerCase()===value.toLowerCase());if(found){setSelectedProductId(found.id);setBarcodeInput("");setCreateMessage("Scanned "+found.name+".");}else{setCreateMessage("No active product matches that barcode or SKU.");}}
 async function createWorkspace(e:FormEvent){
  e.preventDefault();setWorkspaceBusy(true);setWorkspaceMessage("");
  try{
   const tokenResult=await authClient.token();
   const token=tokenResult.data?.token;
   if(!token)throw new Error("Your session could not be verified. Please sign in again.");
   const result=await fetch("/api/create-workspace",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token,"x-workspace-id":selectedWorkspaceId},body:JSON.stringify({name:workspaceName})});
   const body=await result.json();
   if(!result.ok)throw new Error(body.error||"Workspace setup failed.");
   const refreshedToken=await authClient.token();const membershipResponse=await fetch("/api/me",{headers:{Authorization:"Bearer "+refreshedToken.data?.token}});const membershipBody=await membershipResponse.json();if(!membershipResponse.ok)throw new Error(membershipBody.error||"Workspace was created but membership could not be refreshed.");const available=Array.isArray(membershipBody.memberships)?membershipBody.memberships.filter((m:any)=>typeof m.scope_id==="string"&&typeof m.workspace_name==="string"):[];setWorkspaces(available);setSelectedWorkspaceId(available[0]?.scope_id??"");if(available[0]?.scope_id)window.localStorage.setItem("active-workspace",available[0].scope_id);setWorkspaceAccess(available.length>0);setWorkspaceMessage("Workspace created successfully.");
  }catch(error){setWorkspaceMessage(error instanceof Error?error.message:"Workspace setup failed.");}
  finally{setWorkspaceBusy(false);}
 }

 const [email,setEmail]=useState(""); const [password,setPassword]=useState(""); const [error,setError]=useState(""); const [busy,setBusy]=useState(false); const [active,setActive]=useState<string>(product.nav[0]);
 async function signIn(e:FormEvent){
  e.preventDefault();setBusy(true);setError("");
  try{
   if(mode==="signup"){
    if(fullName.trim().length<2)throw new Error("Enter your full name.");
    const created=await authClient.signUp.email({email,password,name:fullName.trim()});
    if(created.error)throw new Error(created.error.message||"Account creation failed.");
   }
   const result=await authClient.signIn.email({email,password});
   if(result.error)throw new Error(result.error.message||"Sign-in failed. Check your details.");
  }catch(error){setError(error instanceof Error?error.message:"Unable to complete authentication.");}
  finally{setBusy(false);}
 }
 if(isPending||workspaceLoading)return <main className="auth-shell"><div className="auth-card">Checking secure workspace access…</div></main>;
 if(session?.user&&!workspaceAccess&&workspaces.length>1)return <main className="auth-shell"><section className="auth-card"><div className="brand-mark">{product.name.slice(0,1)}</div><p className="eyebrow">WORKSPACE SELECTION</p><h1>Choose a workplace.</h1><p className="muted">Select the organisation you intend to work in. All protected requests will be limited to this selection.</p><label>Active workplace<select value={selectedWorkspaceId} onChange={e=>selectWorkspace(e.target.value)}><option value="">Choose a workplace…</option>{workspaces.map(w=><option key={w.scope_id} value={w.scope_id}>{w.workspace_name} · {w.role}</option>)}</select></label><button type="button" className="quiet" onClick={()=>authClient.signOut()}>Sign out</button></section></main>;
 if(session?.user&&!workspaceAccess)return <main className="auth-shell"><section className="auth-card"><div className="brand-mark">!</div><p className="eyebrow">ACCESS CONTROL</p><h1>Workspace access pending.</h1><p className="muted">{workspaceMessage}</p><p className="fine">Create your first workspace below, or ask an administrator to invite you to an existing one.</p><form onSubmit={createWorkspace}><label>Workspace name<input value={workspaceName} onChange={e=>setWorkspaceName(e.target.value)} minLength={2} maxLength={100} required placeholder="e.g. Acacia Business" /></label><button type="submit" disabled={workspaceBusy}>{workspaceBusy?"Creating workspace…":"Create workspace"}</button></form><button onClick={()=>authClient.signOut()}>Sign out</button></section></main>;
 if(isPending)return <main className="auth-shell"><div className="auth-card">Loading secure workspace…</div></main>;
 if(!session?.user)return <main className="auth-shell"><section className="auth-card"><div className="brand-mark">{product.name.slice(0,1)}</div><p className="eyebrow">{product.tag}</p><h1>{mode==="signin"?"Welcome back.":"Create your account."}</h1><p className="muted">{mode==="signin"?"Sign in to your "+product.name+" workspace.":"Create an account to set up your workspace."}</p><form onSubmit={signIn}>{mode==="signup"&&<label>Full name<input value={fullName} onChange={e=>setFullName(e.target.value)} minLength={2} required autoComplete="name"/></label>}<label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email"/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password"/></label>{error&&<p className="error" role="alert">{error}</p>}<button disabled={busy}>{busy?(mode==="signin"?"Signing in…":"Creating account…"):(mode==="signin"?"Sign in securely":"Create account")}</button><button type="button" className="quiet" onClick={()=>{setMode(mode==="signin"?"signup":"signin");setError("");}}>{mode==="signin"?"New here? Create an account":"Already registered? Sign in"}</button></form><p className="fine">New workspace accounts will be provisioned by your administrator.</p></section></main>;
 return <div className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark">{product.name.slice(0,1)}</span><span>{product.name}</span></div><p className="eyebrow side-label">{product.tag}</p><nav>{product.nav.map(item=><button key={item} className={active===item?"nav-item active":"nav-item"} onClick={()=>setActive(item)}>{item}</button>)}</nav><div className="workspace-switcher"><label htmlFor="active-workspace">ACTIVE WORKSPACE</label><select id="active-workspace" value={selectedWorkspaceId} onChange={e=>selectWorkspace(e.target.value)} aria-label="Select active workspace">{workspaces.map(w=><option key={w.scope_id} value={w.scope_id}>{w.workspace_name} · {w.role}</option>)}</select></div><div className="side-foot"><span className="online-dot"/>Workspace connected</div></aside><main className="main"><header className="topbar"><div><span className="eyebrow">WORKSPACE / {active.toUpperCase()}</span><h1>{active}</h1></div><div className="user-area"><span>{session.user.name||session.user.email}</span><button className="quiet" onClick={()=>authClient.signOut()}>Sign out</button></div></header><section className="welcome"><div><p className="eyebrow">OPERATIONS SNAPSHOT</p><h2>{product.desc}</h2><p className="muted">A live-ready workspace foundation. Connect operational records and invite your team as setup progresses.</p></div><div className="date-chip">FRIDAY · 01 JAN 2027</div></section><section className="metric-grid">{(overview?.metrics??product.cards.map(([label])=>[label,"—",overviewStatus==="error"?"Live data unavailable":"Loading live data…"])).map(([label,value,note])=><article className="metric" key={label}><span>{label}</span><strong>{value}</strong><small>{note}</small></article>)}</section><section className="quick-create"><div><p className="eyebrow">WORKSPACE SETUP</p><h3>Add a product</h3></div><form onSubmit={createRecord}><label>SKU<input name="sku" required maxLength={60} placeholder="e.g. DRK-001"/></label><label>Product name<input name="name" required minLength={2} maxLength={160} placeholder="Product name"/></label><label>Selling price (KES)<input name="selling_price" type="number" min="0" step="0.01" required/></label><label>Cost price (KES)<input name="cost_price" type="number" min="0" step="0.01" defaultValue="0" required/></label><label>Barcode (optional)<input name="barcode" maxLength={100}/></label><button type="submit" disabled={createBusy}>{createBusy?"Saving…":"Save record"}</button>{createMessage&&<p className="form-feedback" role="status">{createMessage}</p>}</form></section><section className="quick-create"><div><p className="eyebrow">CHECKOUT</p><h3>Record a sale</h3></div><form onSubmit={createRecord}><input type="hidden" name="kind" value="sale"/><input type="hidden" name="payment_method" value="cash"/><label>Branch<select name="branch_id" required defaultValue=""><option value="" disabled>Choose branch</option>{(overview?.branches??[]).map(b=><option key={b.id} value={b.id}>{b.name} · {b.code}</option>)}</select></label><label>Scan barcode / SKU<input value={barcodeInput} onChange={e=>setBarcodeInput(e.target.value)} onKeyDown={handleBarcodeKey} placeholder="Scan product barcode and press Enter" autoComplete="off"/></label><label>Product<select name="product_id" required value={selectedProductId} onChange={e=>setSelectedProductId(e.target.value)}><option value="" disabled>Choose product</option>{(overview?.products??[]).map(p=><option key={p.id} value={p.id}>{p.sku} · {p.name} · KES {Number(p.selling_price).toLocaleString("en-KE")}</option>)}</select></label><label>Quantity<input name="quantity" type="number" min="0.001" step="0.001" defaultValue="1" required/></label><button type="submit" disabled={createBusy||!overview?.branches?.length||!overview?.products?.length}>{createBusy?"Saving…":"Complete sale"}</button>{createMessage&&<p className="form-feedback" role="status">{createMessage}</p>}</form></section><section className="quick-create"><div><p className="eyebrow">INVENTORY CONTROL</p><h3>Receive or adjust stock</h3></div><form onSubmit={createRecord}><input type="hidden" name="kind" value="adjust_stock"/><label>Branch<select name="branch_id" required defaultValue=""><option value="" disabled>Choose branch</option>{(overview?.branches??[]).map(b=><option key={b.id} value={b.id}>{b.name} · {b.code}</option>)}</select></label><label>Product<select name="product_id" required defaultValue=""><option value="" disabled>Choose product</option>{(overview?.products??[]).map(p=><option key={p.id} value={p.id}>{p.sku} · {p.name}</option>)}</select></label><label>Quantity change<input name="quantity_delta" type="number" step="0.001" required placeholder="Positive to receive, negative to reduce"/></label><label>Reason<input name="reason" required minLength={3} maxLength={80} placeholder="Purchase receipt, damage, correction…"/></label><small>Positive values add stock; negative values reduce it. The system blocks adjustments that would make stock negative.</small><button type="submit" disabled={createBusy||!overview?.branches?.length||!overview?.products?.length}>{createBusy?"Recording…":"Save stock movement"}</button>{createMessage&&<p className="form-feedback" role="status">{createMessage}</p>}</form></section><section className="panel"><div className="panel-head"><div><p className="eyebrow">RECEIPT CENTRE</p><h3>Recent sales receipts</h3></div><span className="demo-label">{overview?.recentSales?.length??0} sales</span></div><div className="table-wrap"><table><thead><tr><th>RECEIPT</th><th>BRANCH</th><th>DATE</th><th>TOTAL</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>{(overview?.recentSales??[]).map(s=><tr key={s.id}><td>{s.receipt_number}</td><td>{s.branch_name}</td><td>{new Date(s.created_at).toLocaleString("en-KE")}</td><td>KES {Number(s.total).toLocaleString("en-KE")}</td><td>{s.status}</td><td><button type="button" disabled={createBusy} onClick={()=>loadSaleReceipt(s.id)}>View / print</button></td></tr>)}{!overview?.recentSales?.length&&<tr><td colSpan={6}>No sales recorded yet.</td></tr>}</tbody></table></div>{saleReceipt&&<div className="receipt-view"><div className="panel-head"><div><p className="eyebrow">RECEIPT PREVIEW</p><h3>{saleReceipt.branch_name}</h3></div><button type="button" onClick={()=>window.print()}>Print receipt</button></div><p>{saleReceipt.receipt_number} · {new Date(saleReceipt.created_at).toLocaleString("en-KE")}</p><div className="table-wrap"><table><thead><tr><th>ITEM</th><th>QTY</th><th>PRICE</th><th>TOTAL</th></tr></thead><tbody>{saleReceipt.lines.map((line:any,i:number)=><tr key={i}><td>{line.description}</td><td>{line.quantity}</td><td>KES {Number(line.unit_price).toLocaleString("en-KE")}</td><td>KES {Number(line.line_total).toLocaleString("en-KE")}</td></tr>)}</tbody></table></div><p>Subtotal KES {Number(saleReceipt.subtotal).toLocaleString("en-KE")} · Tax KES {Number(saleReceipt.tax_total).toLocaleString("en-KE")}</p><h3>Total KES {Number(saleReceipt.total).toLocaleString("en-KE")}</h3><p>Payments: {(saleReceipt.payments??[]).map((p:any)=>p.method+" "+p.status+" KES "+Number(p.amount).toLocaleString("en-KE")).join(" · ")}</p></div>}</section><section className="panel"><div className="panel-head"><div><p className="eyebrow">WORK QUEUE</p><h3>{active==="Floor"?"Service activity":active==="Inbox"?"Conversation queue":active==="All documents"?"Recently controlled records":active==="General ledger"?"Ledger activity":active==="People"?"People operations":active==="Projects"?"Delivery overview":active==="Trade overview"?"Trade activity":"Recent activity"}</h3></div><span className="demo-label">{overviewStatus==="ready"?"Live workspace data":overviewStatus==="error"?"Live data unavailable":"Loading live data…"}</span></div><div className="table-wrap"><table><thead><tr><th>REFERENCE</th><th>DETAIL</th><th>VALUE / CONTEXT</th><th>STATUS</th></tr></thead><tbody>{(overview?.records??[]).map((row,i)=><tr key={row[0]}>{row.map((cell,j)=><td key={j}>{j===3?<span className={"status s"+i}>{cell}</span>:cell}</td>)}</tr>)}{(!overview||overview.records.length===0)&&<tr><td colSpan={4}>{overviewStatus==="error"?"Unable to load live records.":overviewStatus==="loading"?"Loading sales…":"No sales recorded yet."}</td></tr>}</tbody></table></div></section><footer>Secure workspace · {product.name} · Development environment</footer></main></div>
}