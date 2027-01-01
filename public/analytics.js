const api=window.GIGO_API;
const status=document.querySelector("#analytics-status"),stats=document.querySelector("#analytics-stats"),pipeline=document.querySelector("#analytics-pipeline");
const whopVerifyButton=document.querySelector("#whop-verify-button");
const whopVerifyStatus=document.querySelector("#whop-verify-status");
let whopSetupState=null;
async function verifyWhopConnection(){
  if(!whopVerifyStatus)return false;
  if(!whopSetupState?.management_configured){
    const missing=(whopSetupState?.missing_management_settings||[]).join(", ")||"WHOP_API_KEY";
    whopVerifyStatus.textContent="Verification is not ready. Configure the missing Worker setting(s): "+missing+". No credential values belong in this page.";
    return false;
  }
  if(whopVerifyButton){whopVerifyButton.disabled=true;whopVerifyButton.textContent="Verifying…";}
  whopVerifyStatus.textContent="Checking the server-side Whop API key and configured business account…";
  try{
    const result=await api.request("/api/v1/integrations/whop/verify");
    if(result?.authenticated!==true||result?.account_id_matches!==true)throw new Error("Whop did not confirm both authentication and the configured business account.");
    const capabilities=Array.isArray(result.capabilities)?result.capabilities.join(", "):"";
    whopVerifyStatus.textContent="Verified: Whop authenticated successfully and the configured business account is reachable. Read capabilities: "+capabilities+". This does not enable unsupported or financial actions.";
    return true;
  }catch(error){
    whopVerifyStatus.textContent="Whop verification failed: "+String(error?.message||"Check the Account API key permissions and configured business ID.");
    return false;
  }finally{
    if(whopVerifyButton){whopVerifyButton.disabled=false;whopVerifyButton.textContent="Verify Whop API connection";}
  }
}
if(whopVerifyButton)whopVerifyButton.addEventListener("click",async()=>{const verified=await verifyWhopConnection();if(verified)await loadWhopWebhookDiagnostics();});
const whopWebhookRefresh=document.querySelector("#whop-webhook-refresh");
const whopWebhookStatus=document.querySelector("#whop-webhook-status");
const whopWebhookList=document.querySelector("#whop-webhook-list");
const whopWebhookDeliveries=document.querySelector("#whop-webhook-deliveries");
async function loadWhopWebhookDiagnostics(){
  if(!whopWebhookStatus||!whopSetupState?.management_configured){
    if(whopWebhookStatus)whopWebhookStatus.textContent="Configure and verify the Whop Account API connection before loading webhook diagnostics.";
    return;
  }
  if(whopWebhookRefresh){whopWebhookRefresh.disabled=true;whopWebhookRefresh.textContent="Loading…";}
  whopWebhookStatus.textContent="Reading registered Whop webhooks and recent payment delivery attempts…";
  whopWebhookList.innerHTML="";whopWebhookDeliveries.innerHTML="";
  try{
    const result=await api.request("/api/v1/integrations/whop/manage/webhooks");
    const webhooks=Array.isArray(result?.webhooks)?result.webhooks:[];
    if(!webhooks.length){
      whopWebhookList.innerHTML='<article class="module-card"><h3>No webhooks returned</h3><p>Whop returned no webhook registrations for the configured business account. Confirm the webhook is attached to this same account in Whop.</p></article>';
      whopWebhookStatus.textContent="The Whop API responded, but no webhook registrations were returned. This is different from a delivery being rejected by GiGo.";
    }else{
      whopWebhookList.innerHTML=webhooks.map(h=>{
        const events=Array.isArray(h.events)?h.events:[];
        const matches=h.resource_matches_configured_account===true;
        return '<article class="module-card"><h3>Webhook '+api.esc(h.id||"ID unavailable")+'</h3><p>Enabled: '+(h.enabled===true?"Yes":h.enabled===false?"No":"Unknown")+' · Account resource: '+(matches?"matches configured business":"does not match / unknown")+'</p><p>Resource ID: '+api.esc(h.resource_id||"Not supplied")+'</p><p>Events: '+api.esc(events.join(", ")||"None listed")+'</p><p>Last failure: '+api.esc(h.last_failure_at||h.failing_since||"Not reported")+'</p><button class="secondary-button" type="button" data-whop-details="'+api.esc(h.id||"")+'" '+(h.id?"":"disabled")+'>Inspect registration details</button> <button class="secondary-button" type="button" data-whop-deliveries="'+api.esc(h.id||"")+'" '+(h.id?"":"disabled")+'>Inspect payment.succeeded deliveries</button></article>';
      }).join("");
      whopWebhookStatus.textContent="Loaded "+webhooks.length+" webhook registration(s). Select a webhook to inspect its latest payment.succeeded delivery attempts.";
    }
  }catch(error){
    whopWebhookStatus.textContent="Could not list Whop webhooks: "+String(error?.message||"Unknown error")+". This is an API diagnostic failure, not proof that Whop sent a delivery.";
  }finally{
    if(whopWebhookRefresh){whopWebhookRefresh.disabled=false;whopWebhookRefresh.textContent="Refresh diagnostics";}
  }
}
async function loadWhopWebhookDetails(webhookId){
  if(!webhookId||!whopWebhookDeliveries)return;
  whopWebhookDeliveries.innerHTML='<article class="module-card"><p>Loading registered webhook configuration…</p></article>';
  try{
    const result=await api.request("/api/v1/integrations/whop/manage/webhooks/"+encodeURIComponent(webhookId));
    const h=result?.webhook||{};
    const show=value=>value===true?"Yes":value===false?"No":"Not returned";
    const events=Array.isArray(h.events)?h.events:[];
    const testable=Array.isArray(h.testable_events)?h.testable_events:[];
    whopWebhookDeliveries.innerHTML='<article class="module-card"><h3>Registered webhook configuration</h3><p>Webhook: '+api.esc(h.id||webhookId)+'</p><p>Resource ID: '+api.esc(h.resource_id||"Not returned")+' · Matches configured account: '+show(h.resource_matches_configured_account)+'</p><p>Enabled: '+show(h.enabled)+' · Child-resource events: '+show(h.child_resource_events)+'</p><p>Payload API version: '+api.esc(h.api_version||"Not returned")+' · Pinned payload date: '+api.esc(h.api_version_date||"Unpinned / not returned")+'</p><p>Subscribed events: '+api.esc(events.join(", ")||"None returned")+'</p><p>Testable events: '+api.esc(testable.join(", ")||"None returned")+'</p><p>Consecutive failures: '+api.esc(h.consecutive_failures??"Not returned")+' · Disabled reason: '+api.esc(h.disabled_reason||"None reported")+'</p><p>Failing since: '+api.esc(h.failing_since||"Not reported")+' · Last failure: '+api.esc(h.last_failure_at||"Not reported")+'</p><p>Destination: '+api.esc(h.url||"Not returned")+'</p></article>';
  }catch(error){
    whopWebhookDeliveries.innerHTML='<article class="module-card"><h3>Registration detail lookup failed</h3><p>'+api.esc(error?.message||"Unknown error")+'</p></article>';
  }
}
async function loadWhopWebhookDeliveries(webhookId){
  if(!webhookId||!whopWebhookDeliveries)return;
  whopWebhookDeliveries.innerHTML='<article class="module-card"><p>Loading delivery metadata…</p></article>';
  try{
    const result=await api.request("/api/v1/integrations/whop/manage/webhooks/"+encodeURIComponent(webhookId)+"/deliveries");
    const rows=Array.isArray(result?.deliveries)?result.deliveries:[];
    whopWebhookDeliveries.innerHTML=rows.length?rows.map(d=>{
      const ids=Array.isArray(d.account_id_candidates)?d.account_id_candidates:[];
      return '<article class="module-card"><h3>'+api.esc(d.event||"Webhook delivery")+'</h3><p>Sent: '+api.esc(d.sent_at||"Not reported")+'</p><p>Whop status: '+api.esc(d.status||"Unknown")+' · HTTP response: '+api.esc(d.response_code??"Not reported")+'</p><p>Webhook resource: '+api.esc(d.resource_id||"Not reported")+'</p><p>Account ID candidates: '+api.esc(ids.join(", ")||"None found in inspected fields")+'</p><p>Account match: '+(d.account_id_matches_configured_account===true?"Yes": "No / insufficient identifiers")+'</p><p>Payload keys: '+api.esc((d.payload_top_level_keys||[]).join(", ")||"None")+'; data keys: '+api.esc((d.data_top_level_keys||[]).join(", ")||"None")+'</p></article>';
    }).join(""):'<article class="module-card"><h3>No payment.succeeded delivery records returned</h3><p>Whop did not return delivery attempts for this webhook in the queried page. This does not establish that GiGo received a request.</p></article>';
  }catch(error){
    whopWebhookDeliveries.innerHTML='<article class="module-card"><h3>Delivery lookup failed</h3><p>'+api.esc(error?.message||"Unknown error")+'</p></article>';
  }
}
if(whopWebhookRefresh)whopWebhookRefresh.addEventListener("click",()=>{void loadWhopWebhookDiagnostics();});
if(whopWebhookList)whopWebhookList.addEventListener("click",event=>{
  const detailsButton=event.target.closest("[data-whop-details]");
  const deliveriesButton=event.target.closest("[data-whop-deliveries]");
  if(detailsButton)void loadWhopWebhookDetails(detailsButton.dataset.whopDetails);
  else if(deliveriesButton)void loadWhopWebhookDeliveries(deliveriesButton.dataset.whopDeliveries);
});
const modules=[
  ["projects","/api/v1/projects"],
  ["tasks","/api/v1/tasks"],
  ["research","/api/v1/research/runs"],
  ["partners","/api/v1/partners"],
  ["leads","/api/v1/leads"],
  ["offers","/api/v1/offers"],
  ["campaigns","/api/v1/outreach/campaigns"],
  ["marketing","/api/v1/marketing/assets"],
  ["creative","/api/v1/creative/briefs"],
  ["support","/api/v1/customers/cases"],
  ["operations","/api/v1/operations/events"]
];
function countCard(label,value,detail){return '<article class="stat-card"><span>'+api.esc(label)+'</span><strong>'+api.esc(value)+'</strong><small>'+api.esc(detail)+'</small></article>';}
function moduleCard(label,value,detail,href){return '<a class="module-card" href="'+href+'"><h3>'+api.esc(label)+'</h3><strong>'+api.esc(value)+'</strong><p>'+api.esc(detail)+'</p><b>Open module →</b></a>';}

const kpis=document.querySelector("#analytics-kpis");
const activityChart=document.querySelector("#analytics-activity-chart");
const taskChart=document.querySelector("#analytics-task-chart");
const taskLegend=document.querySelector("#analytics-task-legend");
const pipelineChart=document.querySelector("#analytics-pipeline-chart");
const inventory=document.querySelector("#analytics-inventory");
const operationsChart=document.querySelector("#analytics-operations-chart");
const recentEvents=document.querySelector("#analytics-recent-events");
const numberFormat=value=>Number(value||0).toLocaleString();
const barColors=["#34c6d8","#7b8cff","#b17bea","#37b99a","#e7b85d","#4f9ed8","#d27cba","#66c5a2","#8c9aa8","#e08c65"];
function renderOperationsActivity(events){
 if(!operationsChart||!recentEvents)return;
 const dayKey=date=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
 const today=new Date();const days=Array.from({length:7},(_,index)=>{const date=new Date(today.getFullYear(),today.getMonth(),today.getDate()-6+index);return {date,key:dayKey(date),label:date.toLocaleDateString(undefined,{weekday:"short"})};});
 const counts=days.map(day=>events.filter(event=>{const date=new Date(event.created_at);return Number.isFinite(date.getTime())&&dayKey(date)===day.key;}).length);
 const max=Math.max(1,...counts);
 operationsChart.innerHTML='<div class="analytics-event-bars">'+days.map((day,index)=>'<div class="analytics-event-day"><strong>'+numberFormat(counts[index])+'</strong><div class="analytics-event-track"><i style="height:'+Math.max(counts[index]?4:0,counts[index]/max*100)+'%"></i></div><span>'+api.esc(day.label)+'</span></div>').join("")+'</div><p class="analytics-chart-note">'+numberFormat(events.length)+' audit events in the latest 100 records returned by the owner-scoped event feed. Empty days represent zero recorded events, not missing business activity.</p>';
 const severityLabel=value=>String(value||"info").replace(/_/g," ");
 recentEvents.innerHTML=events.slice(0,6).map(event=>'<article class="analytics-event-item"><i class="analytics-severity analytics-severity-'+api.esc(event.severity||"info")+'"></i><div><strong>'+api.esc(event.title||event.event_type||"Operation event")+'</strong><p>'+api.esc(event.detail||event.event_type||"Saved operational event")+'</p><small>'+api.esc(severityLabel(event.severity))+' · '+api.esc(event.created_at?new Date(event.created_at).toLocaleString():"Time unavailable")+'</small></div></article>').join("")||'<div class="analytics-empty">No operational audit events have been recorded yet.</div>';
}

function renderAnalyticsVisuals(data){
 const projects=data.projects||[],tasks=data.tasks||[],research=data.research||[],partners=data.partners||[],leads=data.leads||[],offers=data.offers||[],campaigns=data.campaigns||[],marketing=data.marketing||[],creative=data.creative||[],support=data.support||[],operations=data.operations||[];
 const active=projects.filter(x=>x.status==="active").length;
 const open=tasks.filter(x=>!["done","completed","cancelled"].includes(String(x.status||"").toLowerCase())).length;
 const approved=campaigns.filter(x=>x.approval_status==="approved"&&x.status==="active").length;
 const cards=[["Active projects",active,"Projects currently marked active","◈"],["Open tasks",open,"Work not completed or cancelled","✓"],["Leads in CRM",leads.length,"Saved prospect records","◎"],["Partner candidates",partners.length,"Saved partner profiles","♧"]];
 kpis.innerHTML=cards.map((x,i)=>'<article class="analytics-kpi" style="--kpi-accent:'+barColors[i]+'"><div class="analytics-kpi-top"><span>'+api.esc(x[0])+'</span><b>'+x[3]+'</b></div><strong>'+numberFormat(x[1])+'</strong><small>'+api.esc(x[2])+'</small></article>').join("");
 const rows=[["Projects",projects.length,"Initiatives and delivery status","/projects"],["Tasks",tasks.length,"All saved tasks, including completed","/tasks"],["Research",research.length,"Research runs and briefs","/research"],["Leads & CRM",leads.length,"Prospect and pipeline records","/leads"],["Partners",partners.length,"Creator and distribution candidates","/partners"],["Offers",offers.length,"Offer drafts and saved offers","/offers"],["Outreach",campaigns.length,"Campaign records","/outreach"],["Marketing",marketing.length,"Marketing assets and drafts","/marketing"],["Creative",creative.length,"Creative production briefs","/creative"],["Customer Success",support.length,"Internal support cases","/customers"]];
 const max=Math.max(1,...rows.map(r=>r[1]));
 activityChart.innerHTML=rows.map((r,i)=>'<div class="analytics-bar-row"><span>'+api.esc(r[0])+'</span><div class="analytics-bar-track"><i style="width:'+Math.max(r[1]?3:0,r[1]/max*100)+'%;background:'+barColors[i]+'"></i></div><b>'+numberFormat(r[1])+'</b></div>').join("");
 const statuses=[["To do",tasks.filter(x=>["todo","to_do","pending"].includes(String(x.status||"").toLowerCase())).length,"#36bfd1"],["In progress",tasks.filter(x=>["in_progress","in progress","doing"].includes(String(x.status||"").toLowerCase())).length,"#7b8cff"],["Blocked",tasks.filter(x=>String(x.status||"").toLowerCase()==="blocked").length,"#e5ad5b"],["Completed",tasks.filter(x=>["done","completed"].includes(String(x.status||"").toLowerCase())).length,"#35b995"],["Cancelled",tasks.filter(x=>String(x.status||"").toLowerCase()==="cancelled").length,"#748493"]];
 const total=statuses.reduce((n,s)=>n+s[1],0);
 taskChart.innerHTML=total?'<div class="analytics-stack">'+statuses.filter(s=>s[1]>0).map(s=>'<i title="'+api.esc(s[0]+": "+s[1])+'" style="width:'+(s[1]/total*100)+'%;background:'+s[2]+'"></i>').join("")+'</div><div class="analytics-task-total"><strong>'+numberFormat(total)+'</strong><span>tasks classified by status</span></div>':'<div class="analytics-empty">No task records available yet.</div>';
 taskLegend.innerHTML=statuses.map(s=>'<span><i style="background:'+s[2]+'"></i>'+api.esc(s[0])+' <b>'+numberFormat(s[1])+'</b></span>').join("");
 const pipelineRows=[["Leads",leads.length],["Partners",partners.length],["Offers",offers.length],["Campaigns",campaigns.length]];
 const pmax=Math.max(1,...pipelineRows.map(r=>r[1]));
 pipelineChart.innerHTML=pipelineRows.map((r,i)=>'<div class="pipeline-stage"><div><span>'+r[0]+'</span><b>'+numberFormat(r[1])+'</b></div><div class="analytics-bar-track"><i style="width:'+Math.max(r[1]?3:0,r[1]/pmax*100)+'%;background:'+barColors[i]+'"></i></div></div>').join("");
 inventory.innerHTML=rows.map(r=>'<tr><td><strong>'+api.esc(r[0])+'</strong></td><td class="table-number">'+numberFormat(r[1])+'</td><td>'+api.esc(r[2])+'</td><td><a href="'+r[3]+'">Open ↗</a></td></tr>').join("");
}

async function loadAnalytics(){
  status.textContent="Loading saved workspace data…";
  const results=await Promise.allSettled(modules.map(async([name,path])=>[name,await api.request(path)]));
  const data={};const failed=[];
  for(const result of results){
    if(result.status!=="fulfilled"){failed.push("one or more modules");continue;}
    const [name,value]=result.value;
    data[name]=Array.isArray(value)?value:(Array.isArray(value?.data)?value.data:[]);
  }
  const projects=data.projects||[],tasks=data.tasks||[],research=data.research||[],partners=data.partners||[],leads=data.leads||[],offers=data.offers||[],campaigns=data.campaigns||[],marketing=data.marketing||[],creative=data.creative||[],support=data.support||[];
  const activeProjects=projects.filter(x=>x.status==="active").length;
  const openTasks=tasks.filter(x=>!["done","completed","cancelled"].includes(String(x.status||"").toLowerCase())).length;
  const approvedCampaigns=campaigns.filter(x=>x.approval_status==="approved"&&x.status==="active").length;
  stats.innerHTML=[countCard("Research briefs",research.length,"Saved research runs"),countCard("Offers",offers.length,"Saved offer records"),countCard("Outreach campaigns",campaigns.length,"Campaign records"),countCard("Approved campaigns",approvedCampaigns,"Approved active campaign policies"),countCard("Marketing drafts",marketing.length,"Saved content awaiting review or publishing"),countCard("Creative briefs",creative.length,"Saved creative production briefs"),countCard("Support cases",support.length,"Internal customer support records")].join("");
  renderAnalyticsVisuals(data);
  renderOperationsActivity(data.operations||[]);
  pipeline.innerHTML=[
    moduleCard("Projects",projects.length,"Initiatives and delivery status","/projects"),
    moduleCard("Tasks",openTasks,"Open work items","/tasks"),
    moduleCard("Research",research.length,"Briefs and evidence records","/research"),
    moduleCard("Leads & CRM",leads.length,"Prospects and pipeline records","/leads"),
    moduleCard("Partner Studio",partners.length,"Creator and distribution candidates","/partners"),
    moduleCard("Offers",offers.length,"Saved offers and unit-economics drafts","/offers"),
    moduleCard("Outreach",campaigns.length,"Campaigns and approval state","/outreach"),
    moduleCard("Marketing",marketing.length,"Saved copy drafts; publishing is separate","/marketing"),
    moduleCard("Creative Studio",creative.length,"Briefs and production tracking","/creative"),
    moduleCard("Customer Success",support.length,"Internal cases and unsent response drafts","/customers")
  ].join("");

  const whopStatus=document.querySelector("#whop-sales-status"),whopStats=document.querySelector("#whop-sales-stats"),whopPartners=document.querySelector("#whop-partner-sales"),whopSetup=document.querySelector("#whop-setup-guide");
  try{
    const setup=await api.request("/api/v1/integrations/whop/status");
    whopSetupState=setup;
    const managementVerified=setup.management_configured?await verifyWhopConnection():false;
    if(managementVerified)await loadWhopWebhookDiagnostics();
    if(!setup.management_configured&&whopVerifyStatus){
      const missing=(setup.missing_management_settings||[]).join(", ")||"WHOP_API_KEY";
      whopVerifyStatus.textContent="Not yet configured. Add the missing Worker setting(s): "+missing+"; then use Verify Whop API connection.";
    }
    if(!setup.configured || !setup.management_configured){
      whopSetup.hidden=false;
      const endpoint=setup.webhook_endpoint||"Configure the trusted HTTPS Worker origin first.";
      const missingWebhook=(setup.missing_settings||[]).map(api.esc).join(", ")||"Webhook owner settings are ready.";
      const missingManagement=(setup.missing_management_settings||[]).map(api.esc).join(", ")||"API key is configured.";
      whopSetup.innerHTML='<div><strong>Whop connection setup</strong><p>Webhook endpoint: <code>'+api.esc(endpoint)+'</code></p><p>Webhook settings still needed: '+missingWebhook+'</p><p>Management API settings still needed: '+missingManagement+'</p><p>API verification: '+(managementVerified?'verified against Whop':'not verified')+'</p><p>Subscribe to: payment.succeeded, payment.failed, refund.created and dispute.created.</p><p>Create or manage the Account API key in the <a href="https://whop.com/blog/how-to-use-the-whop-api/" target="_blank" rel="noopener noreferrer">Whop official Account API key setup guide</a>, then store it only as the Cloudflare Worker secret.</p><a href="https://github.com/StanLeeSTT/GiGo/blob/main/docs/WHOP_SETUP.md" target="_blank" rel="noopener noreferrer">Open exact Whop setup instructions</a></div>';
      whopStatus.textContent=managementVerified?"Whop management API verified; signed sales webhook setup is still pending.":"Whop setup is incomplete. Add the missing Cloudflare Worker settings.";
      whopStats.innerHTML="";whopPartners.innerHTML="";return;
    }
    whopSetup.hidden=true;
    const report=await api.request("/api/v1/whop/sales");
    const currencies=Array.isArray(report?.currencies)?report.currencies:[];
    const partners=Array.isArray(report?.partner_sales)?report.partner_sales:[];
    const totalPayments=currencies.reduce((sum,item)=>sum+Number(item.successful_payments||0),0);
    const totalRefunds=currencies.reduce((sum,item)=>sum+Number(item.refunds||0),0);
    const totalFailed=currencies.reduce((sum,item)=>sum+Number(item.failed_payments||0),0);
    const totalDisputes=currencies.reduce((sum,item)=>sum+Number(item.disputes||0),0);
    const amounts=currencies.map(item=>String(item.currency||"UNKNOWN")+" "+Number(item.observed_sales_amount||0).toLocaleString()).join(" · ")||"No sales recorded";
    whopStats.innerHTML=[
      countCard("Verified events",Number(report?.event_count||0),"Latest "+Number(report?.limited_to_latest||500)+" events"),
      countCard("Successful payments",totalPayments,"Whop payment.succeeded events"),
      countCard("Observed sales",amounts,"Grouped by currency; not net proceeds"),
      countCard("Refund events",totalRefunds,"Observed refund.created events"),
      countCard("Failed payments",totalFailed,"Whop payment.failed events"),
      countCard("Disputes",totalDisputes,"Whop dispute.created events")
    ].join("");
    whopPartners.innerHTML=partners.length?partners.map(item=>moduleCard("Partner "+String(item.partner_id),Number(item.successful_payments||0)+" sales",String(item.currency||"UNKNOWN")+" "+Number(item.observed_sales_amount||0).toLocaleString()+" observed","/partners")).join(""):'<article class="module-card"><h3>Partner attribution</h3><p>No attributed partner sales have been received yet.</p></article>';
    whopStatus.textContent=(managementVerified?"Whop management API verified · ":"Whop management API not verified · ")+(Number(report?.event_count||0)?"signed sales feed connected · "+partners.length+" attributed partner record(s).":"webhook receiver is ready; no payment events recorded yet.");
  }catch(error){
    whopStatus.textContent="Whop monitoring is not configured or the sales ledger is not available yet. "+String(error?.message||"");
    whopStats.innerHTML="";
    whopPartners.innerHTML="";
  }

  const timestamp=new Date().toLocaleString();
  status.textContent="Snapshot refreshed "+timestamp+(failed.length?" · Some modules were unavailable; displayed counts may be incomplete.":" · All queried modules responded.");
}
document.querySelector("#refresh-analytics").addEventListener("click",loadAnalytics);
loadAnalytics();
