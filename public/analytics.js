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
if(whopVerifyButton)whopVerifyButton.addEventListener("click",()=>{void verifyWhopConnection();});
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
  ["support","/api/v1/customers/cases"]
];
function countCard(label,value,detail){return '<article class="stat-card"><span>'+api.esc(label)+'</span><strong>'+api.esc(value)+'</strong><small>'+api.esc(detail)+'</small></article>';}
function moduleCard(label,value,detail,href){return '<a class="module-card" href="'+href+'"><h3>'+api.esc(label)+'</h3><strong>'+api.esc(value)+'</strong><p>'+api.esc(detail)+'</p><b>Open module →</b></a>';}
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
  stats.innerHTML=[
    countCard("Active projects",activeProjects,"Saved projects marked active"),
    countCard("Open tasks",openTasks,"Tasks not completed or cancelled"),
    countCard("Research briefs",research.length,"Saved research runs"),
    countCard("Leads",leads.length,"Owner CRM records"),
    countCard("Partner candidates",partners.length,"Saved partner profiles"),
    countCard("Offer drafts",offers.length,"Saved offer records"),
    countCard("Outreach campaigns",campaigns.length,"Campaign records"),
    countCard("Approved campaigns",approvedCampaigns,"Approved active campaign policies"),
    countCard("Marketing drafts",marketing.length,"Saved content awaiting review or publishing"),
    countCard("Creative briefs",creative.length,"Saved creative production briefs"),
    countCard("Support cases",support.length,"Internal customer support records")
  ].join("");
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
