const api=window.GIGO_API,box=document.querySelector("#provider-status");
const readinessStatus=document.querySelector("#readiness-status"),readinessIntegrations=document.querySelector("#readiness-integrations"),readinessModules=document.querySelector("#readiness-modules"),collectionProviderStatuses=document.querySelector("#collection-provider-statuses");
if(readinessStatus&&readinessIntegrations&&readinessModules){
 api.request("/api/v1/assistant/readiness").then(result=>{
  const data=result||{},summary=data.capability_summary||{},readiness=data.readiness||{};
  readinessStatus.textContent=String(summary.available_tools??0)+" available tools · "+String(summary.planned_tools??0)+" planned tools · "+String(data.ai_provider_count??0)+" configured AI providers. Configuration is not live verification.";
  const rows=Array.isArray(readiness.integrations)?readiness.integrations:[];
  readinessIntegrations.innerHTML=rows.map(item=>'<article class="data-card"><div><strong>'+api.esc(item.label)+'</strong><p>'+api.esc(item.detail)+'</p><small>Verification: '+api.esc(item.verification)+'</small></div><span class="status-pill">'+api.esc(item.status)+'</span></article>').join("")||'<div class="empty-card">No integration readiness data returned.</div>';
  const modules=Array.isArray(data.modules)?data.modules:[];
  readinessModules.innerHTML=modules.map(item=>'<article class="data-card"><div><strong>'+api.esc(item.name)+'</strong><p>'+api.esc(item.available_tools)+' available · '+api.esc(item.planned_tools)+' planned</p></div></article>').join("")||'<div class="empty-card">No assistant modules returned.</div>';
  const providers=Array.isArray(data.collection?.provider_statuses)?data.collection.provider_statuses:[];
  if(collectionProviderStatuses)collectionProviderStatuses.innerHTML=providers.map(item=>{
   const quota=item.quota_state&&typeof item.quota_state==="object"?item.quota_state:{};
   return '<article class="data-card"><div><strong>'+api.esc(item.display_name||item.provider_key)+'</strong><p>Credential reference: '+api.esc(item.credential_ref||"none")+' · Runner: '+api.esc(item.runner||"not specified")+'</p><small>Quota: '+api.esc(quota.state||"unknown")+' · Last health check: '+api.esc(item.last_health_check_at||"never")+(item.last_error_code?" · Error: "+api.esc(item.last_error_code):"")+'</small></div><span class="status-pill">'+api.esc(item.status||"unknown")+'</span></article>';
  }).join("")||'<div class="empty-card">No collection providers are registered for this owner.</div>';
 }).catch(error=>{readinessStatus.textContent="Readiness snapshot unavailable: "+error.message;});
}


api.request("/api/v1/assistant/providers").then(data=>{if(!data.configured){box.innerHTML='<div class="empty-card">No eligible free AI provider configured yet.</div>';return;}box.innerHTML=data.providers.map(p=>`<article class="data-card"><div><h3>${api.esc(p.provider)}</h3><p>${p.key_count} configured key(s) · Models: ${p.models.map(api.esc).join(", ")}</p><p>Key IDs: ${p.key_ids.map(api.esc).join(", ")}</p></div><span class="status-pill">Configured</span></article>`).join("");}).catch(e=>box.textContent=e.message);

const signatureInput=document.querySelector("#message-signature"),signatureButton=document.querySelector("#save-message-signature"),signatureStatus=document.querySelector("#signature-status");
if(signatureInput&&signatureButton&&signatureStatus){
  api.request("/api/v1/settings/message-signature").then(data=>{
    if(data.configured&&typeof data.signature_name==="string"){signatureInput.value=data.signature_name;signatureStatus.textContent="Saved signature: "+data.signature_name;}
    else signatureStatus.textContent="Signature is not saved in the database yet. Save it after migration 0038 is applied.";
  }).catch(error=>{signatureStatus.textContent="Signature settings are not connected yet: "+error.message;});
  signatureButton.addEventListener("click",async()=>{
    const signature_name=signatureInput.value.trim();
    signatureButton.disabled=true;signatureStatus.textContent="Saving…";
    try{const data=await api.request("/api/v1/settings/message-signature",{method:"POST",body:JSON.stringify({signature_name})});signatureInput.value=data.signature_name;signatureStatus.textContent="Saved signature: "+data.signature_name;}
    catch(error){signatureStatus.textContent=error.message;}
    finally{signatureButton.disabled=false;}
  });
}

const gmailStatus=document.querySelector("#gmail-status"),gmailConnect=document.querySelector("#gmail-connect"),gmailTestSend=document.querySelector("#gmail-test-send"),gmailConfirm=document.querySelector("#gmail-confirm-identity"),gmailDisconnect=document.querySelector("#gmail-disconnect");
async function loadGmailConnection(){
  if(!gmailStatus)return;
  try{
    const data=await api.request("/api/v1/integrations/gmail/status");
    if(data.connected){
      gmailStatus.textContent=data.identity_verified?"Gmail OAuth connected. You manually confirmed the test message From address as "+data.sender_email+". Campaign sending remains disabled.":"Gmail OAuth connection saved. Intended sender: "+data.sender_email+". This address is not yet verified; send the test, inspect the actual From address, then confirm it. Campaign sending remains disabled.";
      gmailTestSend.disabled=false;gmailConfirm.disabled=!data.connected||data.identity_verified||!data.test_sent;gmailDisconnect.disabled=false;
      gmailConnect.textContent="Reconnect Gmail";
    }else{
      gmailStatus.textContent="Not connected. Connect the intended Gmail account to continue. No email can be sent yet.";
      gmailTestSend.disabled=true;gmailConfirm.disabled=true;gmailDisconnect.disabled=true;gmailConnect.textContent="Connect intended Gmail account";
    }
    const outcome=new URLSearchParams(location.search).get("gmail");
    if(outcome)gmailStatus.textContent+=" OAuth result: "+outcome+".";
  }catch(error){
    gmailStatus.textContent="Gmail connection status unavailable: "+error.message+" Confirm shared quota migration 0060, Gmail OAuth migration 0061 and server secrets are configured.";
    gmailTestSend.disabled=true;gmailConfirm.disabled=true;gmailDisconnect.disabled=true;
  }
}
if(gmailConnect)gmailConnect.addEventListener("click",async()=>{
  gmailConnect.disabled=true;gmailStatus.textContent="Preparing secure Google authorization…";
  try{const data=await api.request("/api/v1/integrations/gmail/connect",{method:"POST",body:JSON.stringify({})});if(!data.authorization_url)throw new Error("Google authorization URL was not returned.");location.assign(data.authorization_url);}
  catch(error){gmailStatus.textContent="Could not start Gmail connection: "+error.message;gmailConnect.disabled=false;}
});
if(gmailTestSend)gmailTestSend.addEventListener("click",async()=>{
  if(!confirm("Send one test email to the intended Gmail address "+ "thegreatmind601@gmail.com" + "? This uses one attempt from GiGo's shared daily outbound budget (initially 10/day; hard ceiling 30)."))return;
  gmailTestSend.disabled=true;gmailStatus.textContent="Sending the one-time Gmail connection test to your own address…";
  try{const data=await api.request("/api/v1/integrations/gmail/test-send",{method:"POST",body:JSON.stringify({})});gmailStatus.textContent="Test accepted by Gmail. Check the received email and verify its actual From address is "+data.expected_from+". Campaign sending is still disabled.";gmailConfirm.disabled=false;}
  catch(error){gmailStatus.textContent="Gmail test was not confirmed: "+error.message;}
  finally{gmailTestSend.disabled=false;}
});
if(gmailConfirm)gmailConfirm.addEventListener("click",async()=>{
  const typed=prompt("Only after checking the received test email, type its exact From address:","");
  if(typed===null)return;
  try{await api.request("/api/v1/integrations/gmail/identity-confirm",{method:"POST",body:JSON.stringify({sender_email:typed.trim().toLowerCase()})});gmailStatus.textContent="Sender address manually confirmed. Campaign sending remains disabled until the separate send-worker review.";gmailConfirm.disabled=true;}
  catch(error){gmailStatus.textContent="Sender confirmation failed: "+error.message;}
});
if(gmailDisconnect)gmailDisconnect.addEventListener("click",async()=>{
  if(!confirm("Disconnect GiGo from Gmail and revoke its Google refresh token?"))return;
  gmailDisconnect.disabled=true;gmailStatus.textContent="Revoking Gmail authorization…";
  try{await api.request("/api/v1/integrations/gmail/disconnect",{method:"POST",body:JSON.stringify({})});gmailStatus.textContent="Gmail disconnected and authorization revoked.";await loadGmailConnection();}
  catch(error){gmailStatus.textContent="Gmail disconnect failed: "+error.message;gmailDisconnect.disabled=false;}
});
loadGmailConnection();

const autonomyStatus=document.querySelector("#autonomy-status"),initializeAutonomy=document.querySelector("#initialize-autonomy"),toggleAutonomyPause=document.querySelector("#toggle-autonomy-pause"),autonomyPolicies=document.querySelector("#autonomy-policies"),autonomyAudit=document.querySelector("#autonomy-audit"),autonomyApprovals=document.querySelector("#autonomy-approvals");
if(autonomyStatus&&initializeAutonomy&&toggleAutonomyPause&&autonomyPolicies){
  let autonomyState=null;
  const scopeLabels={observe:"Observe workspace data",analyse:"Analyse and research",draft:"Create drafts",internal_execute:"Execute internal workspace actions"};
  async function loadAutonomy(){
    try{
      autonomyState=await api.request("/api/v1/autonomy");
      initializeAutonomy.hidden=autonomyState.initialized===true;
      toggleAutonomyPause.disabled=!autonomyState.initialized;
      toggleAutonomyPause.textContent=autonomyState.is_paused?"Resume internal tools":"Pause all tools";
      autonomyStatus.textContent=autonomyState.initialized?(autonomyState.is_paused?"GiGo is PAUSED. "+(autonomyState.pause_reason||""):"GiGo is UNPAUSED. Only enabled, audited internal scopes can run."):"No durable autonomy state exists. GiGo remains paused until initialized.";
      if(autonomyAudit){
        try{
          const audit=await api.request("/api/v1/autonomy/audit?limit=20");
          const events=Array.isArray(audit.events)?audit.events:[];
          autonomyAudit.innerHTML=events.length?events.map(event=>'<article class="data-card"><div><strong>'+api.esc(event.tool_name)+' · '+api.esc(event.decision)+'</strong><p>'+api.esc(event.reason_code)+' · '+api.esc(new Date(event.created_at).toLocaleString())+'</p><p>'+api.esc(event.result_summary||"")+'</p></div></article>').join(""):'<div class="empty-card">No autonomy events recorded yet.</div>';
        }catch(error){autonomyAudit.textContent="Audit history unavailable: "+error.message;}
      }
      if(autonomyApprovals){
        try{
          const approvalData=await api.request("/api/v1/autonomy/approvals");
          const approvals=Array.isArray(approvalData.approvals)?approvalData.approvals:[];
          autonomyApprovals.innerHTML=approvals.length?approvals.map(item=>{
            const expiry=Date.parse(item.expires_at),active=!item.revoked_at&&Number.isFinite(expiry)&&expiry>Date.now()&&Number(item.used_actions)<Number(item.max_actions);
            return '<article class="data-card"><div><strong>'+api.esc(item.tool_name)+' · '+api.esc(item.action_class)+'</strong><p>Target: '+api.esc(item.target_ref)+'</p><p>Parameters SHA-256: '+api.esc(String(item.parameters_sha256||"").slice(0,16))+'…</p><p>Uses: '+api.esc(item.used_actions)+' / '+api.esc(item.max_actions)+' · Expires: '+api.esc(Number.isFinite(expiry)?new Date(expiry).toLocaleString():"invalid")+'</p><p>'+(item.revoked_at?"Revoked":active?"Active approval record":"Expired or exhausted")+'</p></div>'+(active?'<button class="secondary-button" type="button" data-revoke-autonomy-approval="'+api.esc(item.id)+'">Revoke</button>':'')+'</article>';
          }).join(""):'<div class="empty-card">No external approval records exist.</div>';
        }catch(error){autonomyApprovals.textContent="Approval records unavailable: "+error.message;}
      }
      const rows=Array.isArray(autonomyState.policies)?autonomyState.policies:[];
      autonomyPolicies.innerHTML=Object.entries(scopeLabels).map(([scope,label])=>{
        const row=rows.find(item=>item.scope===scope);
        const checked=row?.enabled===true;
        return '<label class="data-card" style="display:flex;align-items:center;gap:12px"><input type="checkbox" data-autonomy-scope="'+scope+'" '+(checked?"checked":"")+' '+(!autonomyState.initialized?"disabled":"")+'><span>'+api.esc(label)+'</span></label>';
      }).join("")+'<article class="data-card"><div><strong>External execution</strong><p>Disabled — campaign-bound approval and provider controls are not yet connected.</p></div><span class="status-pill">Blocked</span></article>';
    }catch(error){autonomyStatus.textContent="Autonomy settings unavailable: "+error.message+" GiGo tools remain fail-closed.";toggleAutonomyPause.disabled=true;initializeAutonomy.disabled=false;}
  }
  initializeAutonomy.addEventListener("click",async()=>{
    initializeAutonomy.disabled=true;autonomyStatus.textContent="Initializing with global pause enabled…";
    try{await api.request("/api/v1/autonomy/initialize",{method:"POST",body:JSON.stringify({})});await loadAutonomy();}
    catch(error){autonomyStatus.textContent=error.message;}
    finally{initializeAutonomy.disabled=false;}
  });
  toggleAutonomyPause.addEventListener("click",async()=>{
    if(!autonomyState)return;
    toggleAutonomyPause.disabled=true;
    try{const isPaused=!autonomyState.is_paused;const payload=isPaused?{is_paused:true,reason:"Paused by owner from settings"}:{is_paused:false};await api.request("/api/v1/autonomy/pause",{method:"POST",body:JSON.stringify(payload)});await loadAutonomy();}
    catch(error){autonomyStatus.textContent=error.message;}
    finally{toggleAutonomyPause.disabled=false;}
  });
  autonomyPolicies.addEventListener("change",async event=>{
    const input=event.target.closest("[data-autonomy-scope]");if(!input||!autonomyState)return;
    input.disabled=true;
    try{await api.request("/api/v1/autonomy/policies",{method:"POST",body:JSON.stringify({scope:input.dataset.autonomyScope,enabled:input.checked,require_approval:false,limits:{}})});await loadAutonomy();}
    catch(error){autonomyStatus.textContent=error.message;await loadAutonomy();}
  });

  if(autonomyApprovals) autonomyApprovals.addEventListener("click",async event=>{
    const button=event.target.closest("[data-revoke-autonomy-approval]");if(!button)return;
    button.disabled=true;
    try{await api.request("/api/v1/autonomy/approvals/"+encodeURIComponent(button.dataset.revokeAutonomyApproval)+"/revoke",{method:"POST",body:JSON.stringify({})});await loadAutonomy();}
    catch(error){autonomyStatus.textContent="Approval revocation failed: "+error.message;button.disabled=false;}
  });
  loadAutonomy();
}

const quotaStatus=document.querySelector("#collection-quota-status");
const quotaFields={
  decodo:{limit:document.querySelector("#decodo-monthly-limit"),enabled:document.querySelector("#decodo-enabled"),usage:document.querySelector("#decodo-usage"),save:document.querySelector("#save-decodo-quota")},
  apify:{limit:document.querySelector("#apify-monthly-limit"),cap:document.querySelector("#apify-run-cap"),enabled:document.querySelector("#apify-enabled"),usage:document.querySelector("#apify-usage"),save:document.querySelector("#save-apify-quota")}
};
async function loadCollectionQuotas(){
  if(!quotaStatus||!quotaFields.decodo.limit||!quotaFields.apify.limit)return;
  try{
    const data=await api.request("/api/v1/collection/quotas");
    const policies=Array.isArray(data.policies)?data.policies:[];
    const usage=Array.isArray(data.usage)?data.usage:[];
    for(const key of ["decodo","apify"]){
      const field=quotaFields[key],policy=policies.find(row=>row.provider_key===key),used=usage.find(row=>row.provider_key===key);
      field.limit.value=String(policy?.monthly_request_limit??0);
      field.enabled.checked=policy?.enabled===true;
      if(key==="apify"&&policy?.max_cost_per_run_usd!=null)field.cap.value=String(policy.max_cost_per_run_usd);
      field.usage.textContent="This month: "+String(used?.requests_reserved??0)+" / "+String(policy?.monthly_request_limit??0)+" reserved requests. "+(policy?.enabled?"Quota policy enabled.":"Quota policy disabled.");
    }
    quotaStatus.textContent="Quota settings loaded. Saving a policy does not activate credentials or collection jobs.";
  }catch(error){quotaStatus.textContent="Quota settings unavailable: "+error.message+" Confirm migration 0048 is applied.";}
}
for(const key of ["decodo","apify"]){
  const field=quotaFields[key];
  if(!field.save)continue;
  field.save.addEventListener("click",async()=>{
    const limit=Number(field.limit.value),enabled=field.enabled.checked;
    const cap=key==="apify"?Number(field.cap.value):null;
    if(!Number.isInteger(limit)||limit<0||limit>100000||(enabled&&limit<1)||(key==="apify"&&(!Number.isFinite(cap)||cap<0.0001||cap>100))){
      quotaStatus.textContent="Enter a valid monthly limit (1–100,000 when enabled)"+(key==="apify"?" and per-run cap (0.0001–100 USD).":".");return;
    }
    field.save.disabled=true;quotaStatus.textContent="Saving "+key+" quota policy…";
    try{
      await api.request("/api/v1/collection/quotas",{method:"POST",body:JSON.stringify({provider_key:key,enabled,monthly_request_limit:limit,max_cost_per_run_usd:cap})});
      quotaStatus.textContent=key+" quota policy saved. Collection remains separately gated by provider health and runner configuration.";
      await loadCollectionQuotas();
    }catch(error){quotaStatus.textContent="Could not save "+key+" quota: "+error.message;}
    finally{field.save.disabled=false;}
  });
}
loadCollectionQuotas();

const telegramStatus=document.querySelector("#telegram-status"),telegramPair=document.querySelector("#telegram-pair"),telegramWebhookSetup=document.querySelector("#telegram-webhook-setup"),telegramDisconnect=document.querySelector("#telegram-disconnect"),telegramPairing=document.querySelector("#telegram-pairing"),telegramDeliveryLog=document.querySelector("#telegram-delivery-log");

const brevoVerify=document.querySelector("#brevo-verify"),brevoStatus=document.querySelector("#brevo-status");
if(brevoVerify&&brevoStatus)brevoVerify.addEventListener("click",async()=>{
 brevoVerify.disabled=true;brevoStatus.textContent="Checking Brevo account and sender using read-only API calls…";
 try{
  const result=await api.request("/api/v1/integrations/brevo/verify");
  brevoStatus.textContent=result.status==="verified"?"Brevo account, sender and domain authentication verified for "+result.sender_email+". No emails were sent.":result.status==="not_configured"?"BREVO_API_KEY is not configured. Add it as a Cloudflare Worker secret and BREVO_SENDER_EMAIL as a Worker variable, then retry.":result.status==="account_verified_sender_unchecked"?"Brevo account verified, but BREVO_SENDER_EMAIL is not configured. No emails were sent.":result.status==="sender_not_active"?"Brevo account verified, but sender "+(result.sender_email||"") +" is not active. No emails were sent.":result.status==="domain_not_authenticated"?"Sender is active, but the sending domain is not authenticated in Brevo. Complete its DNS/DKIM authentication before any sending.":result.status==="domain_not_verified"?"Brevo has not verified the sender domain. Check its DNS records before any sending.":result.status==="domain_not_found"?"The sender domain is not registered in this Brevo account. No emails were sent.":"Brevo verification failed: "+(result.error_code||result.status)+". No emails were sent.";
 }catch(error){brevoStatus.textContent="Brevo verification unavailable: "+error.message;}
 finally{brevoVerify.disabled=false;}
});
const whopVerify=document.querySelector("#whop-verify"),whopHealthStatus=document.querySelector("#whop-health-status");
if(whopVerify&&whopHealthStatus)whopVerify.addEventListener("click",async()=>{
 whopVerify.disabled=true;whopHealthStatus.textContent="Checking Whop account binding…";
 try{const result=await api.request("/api/v1/integrations/whop/verify");whopHealthStatus.textContent=result.authenticated&&result.account_id_matches?"Whop API authentication and configured business account match verified. Mutations remain disabled.":"Whop verification did not confirm the expected account.";}
 catch(error){whopHealthStatus.textContent="Whop verification failed: "+error.message;}
 finally{whopVerify.disabled=false;}
});
const maxunVerify=document.querySelector("#maxun-verify"),maxunHealthStatus=document.querySelector("#maxun-health-status");
if(maxunVerify&&maxunHealthStatus)maxunVerify.addEventListener("click",async()=>{
 maxunVerify.disabled=true;maxunHealthStatus.textContent="Checking configured Maxun service…";
 try{const result=await api.request("/api/v1/integrations/maxun/status");maxunHealthStatus.textContent=result.connected?"Maxun connection verified ("+result.robot_count+" robots).":(result.message||"Maxun is not connected. No run was started.");}
 catch(error){maxunHealthStatus.textContent="Maxun verification failed: "+error.message;}
 finally{maxunVerify.disabled=false;}
});

async function loadTelegramStatus(){
  if(!telegramStatus)return;
  try{
    const data=await api.request("/api/v1/integrations/telegram");
    const connection=data.connection;
    const deliveries=Array.isArray(data.recent_deliveries)?data.recent_deliveries:[];
    if(telegramDeliveryLog)telegramDeliveryLog.innerHTML=deliveries.length?deliveries.map(item=>'<article class="data-card"><div><strong>'+api.esc(item.status)+' · '+api.esc(new Date(item.created_at).toLocaleString())+'</strong><p>Attempts: '+api.esc(item.attempts)+' · '+api.esc(item.last_error|| (item.sent_at?"Delivered":"No delivery receipt yet"))+'</p></div></article>').join(""):'<div class="empty-card">No Telegram briefing deliveries yet.</div>';
    if(connection?.is_enabled){
      telegramStatus.textContent="Connected to your private Telegram account"+(connection.username?" (@"+connection.username+")":"")+". Notifications "+(connection.notifications_enabled?"enabled":"paused")+".";
      telegramDisconnect.disabled=false;
    }else{
      telegramStatus.textContent="Telegram is not paired. Configure the bot secrets, then create a one-time pairing code.";
      telegramDisconnect.disabled=true;
    }
  }catch(error){telegramStatus.textContent="Telegram status unavailable: "+error.message;telegramDisconnect.disabled=true;}
}

const telegramHealthCheck=document.querySelector("#telegram-health-check"),telegramHealthStatus=document.querySelector("#telegram-health-status");
if(telegramHealthCheck&&telegramHealthStatus)telegramHealthCheck.addEventListener("click",async()=>{
 telegramHealthCheck.disabled=true;telegramHealthStatus.textContent="Checking Telegram bot profile and webhook without changing settings…";
 try{
  const result=await api.request("/api/v1/integrations/telegram/health");
  telegramHealthStatus.textContent=result.status==="verified"?"Telegram bot @"+(result.bot_username||"bot")+" and webhook verified. Pending updates: "+result.pending_update_count+".": "Telegram health: "+result.status+". "+(result.error_code||"Check the bot token and trusted Worker webhook origin.");
 }catch(error){telegramHealthStatus.textContent="Telegram health check failed: "+error.message;}
 finally{telegramHealthCheck.disabled=false;}
});
if(telegramWebhookSetup)telegramWebhookSetup.addEventListener("click",async()=>{
  telegramWebhookSetup.disabled=true;telegramStatus.textContent="Registering GiGo's secure Telegram webhook…";
  try{
    const data=await api.request("/api/v1/integrations/telegram/webhook/setup",{method:"POST",body:JSON.stringify({})});
    telegramStatus.textContent="Telegram webhook configured for @"+(data.bot_username||"your bot")+". You can now create a one-time pairing code.";
  }catch(error){telegramStatus.textContent="Webhook setup failed: "+error.message;}
  finally{telegramWebhookSetup.disabled=false;}
});

if(telegramPair)telegramPair.addEventListener("click",async()=>{
  telegramPair.disabled=true;telegramPairing.hidden=false;telegramPairing.textContent="Creating secure pairing code…";
  try{
    const data=await api.request("/api/v1/integrations/telegram",{method:"POST",body:JSON.stringify({})});
    const item=data;
    telegramPairing.textContent="Pairing code: "+item.pairing_code+" · Expires: "+new Date(item.expires_at).toLocaleTimeString()+". In your Telegram bot's private chat, send /start followed by this code.";
    if(item.bot_username){
      const link=document.createElement("a");link.href="https://t.me/"+encodeURIComponent(item.bot_username)+"?start="+encodeURIComponent(item.pairing_code);link.target="_blank";link.rel="noopener noreferrer";link.textContent=" Open your GiGo Telegram bot";telegramPairing.appendChild(link);
    }
  }catch(error){telegramPairing.textContent="Could not create pairing code: "+error.message;}
  finally{telegramPair.disabled=false;}
});
if(telegramDisconnect)telegramDisconnect.addEventListener("click",async()=>{
  if(!confirm("Disconnect GiGo from Telegram? The bot will stop replying and sending briefings."))return;
  telegramDisconnect.disabled=true;telegramStatus.textContent="Disconnecting Telegram…";
  try{await api.request("/api/v1/integrations/telegram",{method:"DELETE",body:JSON.stringify({})});telegramPairing.hidden=true;await loadTelegramStatus();}
  catch(error){telegramStatus.textContent="Could not disconnect Telegram: "+error.message;telegramDisconnect.disabled=false;}
});
loadTelegramStatus();
