const api=window.GIGO_API;
const $=s=>document.querySelector(s);
const fmt=v=>v?new Date(v).toLocaleString(): "Not scheduled";
const card=(title,sub,badge="")=>'<article class="data-card"><div><h3>'+api.esc(title)+'</h3><p>'+api.esc(sub||"")+'</p></div>'+(badge?'<span class="status-pill">'+api.esc(badge)+'</span>':"")+'</article>';
function renderBackendExecution(jobs,workflows,events){
 const rows=[];
 for(const job of jobs.slice(0,12)){
  rows.push({kind:"Job",name:job.input?.task_prompt||job.job_type,status:job.status,at:job.updated_at||job.created_at,error:job.last_error||""});
 }
 for(const event of events.filter(x=>String(x.event_type||"").startsWith("workflow_step_"))){
  rows.push({kind:"Worker event",name:event.title||event.event_type,status:String(event.event_type).replace("workflow_step_",""),at:event.created_at,error:event.severity==="error"?event.detail||"":""});
 }
 for(const workflow of workflows){
  for(const step of (Array.isArray(workflow.steps)?workflow.steps:[])){
   rows.push({kind:"Workflow · "+workflow.name,name:step.step_key+" / "+step.action_name,status:step.status,at:step.updated_at||step.started_at||workflow.updated_at,error:step.last_error||""});
  }
 }
 rows.sort((a,b)=>new Date(b.at||0)-new Date(a.at||0));
 const active=rows.filter(x=>["processing","running"].includes(x.status)).length;
 const failed=rows.filter(x=>["failed","blocked"].includes(x.status)).length;
 const label=$("#backend-live-label");
 if(label)label.textContent=active+" active · "+failed+" needs attention · refreshed "+new Date().toLocaleTimeString();
 const host=$("#backend-execution-list");
 if(!host)return;
 host.innerHTML=rows.slice(0,12).map(item=>'<article class="data-card backend-execution-row"><div><h3>'+api.esc(item.name||item.kind)+'</h3><p>'+api.esc(item.kind)+' · '+fmt(item.at)+(item.error?' · '+api.esc(item.error):"")+'</p></div><span class="status-pill">'+api.esc(item.status)+'</span></article>').join("")||'<div class="empty-card">No backend jobs or workflow steps have been recorded yet.</div>';
}
async function load(){
 const [approvals,schedules,notices,events,jobs,workflows]=await Promise.all([
  api.request("/api/v1/operations/approvals?status=pending"),
  api.request("/api/v1/operations/schedules"),
  api.request("/api/v1/operations/notifications"),
  api.request("/api/v1/operations/events"),
  api.request("/api/v1/operations/jobs"),
  api.request("/api/v1/operations/workflows")
 ]);
 $("#count-approvals").textContent=approvals.length;
 $("#count-schedules").textContent=schedules.filter(x=>x.is_enabled).length;
 $("#count-notifications").textContent=notices.filter(x=>x.channel==="in_app"&&["queued","processing"].includes(x.status)).length;
 $("#count-events").textContent=events.length;
 $("#approval-list").innerHTML=approvals.length?approvals.map(a=>'<article class="data-card"><div><h3>'+api.esc(a.title)+'</h3><p>'+api.esc(a.summary)+'<br>Risk: '+api.esc(a.risk_level)+' · Requested: '+fmt(a.created_at)+(a.expires_at?' · Expires: '+fmt(a.expires_at):"")+'</p><p class="muted-label">Action: '+api.esc(a.action_type)+'</p></div><div class="operation-actions"><button class="primary-button" data-decision="approved" data-id="'+api.esc(a.id)+'">Approve</button><button class="secondary-button" data-decision="rejected" data-id="'+api.esc(a.id)+'">Reject</button></div></article>').join(""):'<div class="empty-card">No pending approvals.</div>';
 $("#job-count").textContent=jobs.length+" saved job(s) · see scheduler health above";
 $("#job-list").innerHTML=jobs.length?jobs.map(j=>'<article class="data-card"><div><h3>'+api.esc(j.input?.task_prompt||j.job_type)+'</h3><p>'+api.esc(j.job_type)+' · Added: '+fmt(j.created_at)+' · Run after: '+fmt(j.run_after)+(j.last_error?' · '+api.esc(j.last_error):"")+'</p>'+(j.progress?.result?'<details class="job-result"><summary>View completed report</summary><pre>'+api.esc(j.progress.result)+'</pre></details>':"")+'</div><div class="operation-actions"><span class="status-pill">'+api.esc(j.status)+'</span>'+(["pending","paused","waiting_for_worker","waiting_for_quota","awaiting_approval"].includes(j.status)?'<button class="secondary-button" data-cancel-job="'+api.esc(j.id)+'">Cancel</button>':"")+'</div></article>').join(""):'<div class="empty-card">No jobs in the queue yet.</div>';
 $("#job-list").querySelectorAll("[data-cancel-job]").forEach(b=>b.addEventListener("click",async()=>{b.disabled=true;try{await api.request("/api/v1/operations/jobs?id="+encodeURIComponent(b.dataset.cancelJob),{method:"PATCH",body:JSON.stringify({status:"cancelled"})});await load();}catch(e){alert(e.message);b.disabled=false;}}));
 $("#workflow-count").textContent=workflows.length+" workflow(s) · owner-only controls";
 $("#workflow-list").innerHTML=workflows.length?workflows.map(w=>{
  const steps=Array.isArray(w.steps)?w.steps:[];
  const completed=steps.filter(s=>s.status==="completed").length;
  const active=steps.filter(s=>s.status==="processing").length;
  const pending=steps.filter(s=>s.status==="pending"&&Number(s.attempt_count||0)===0).length;
  const retryScheduled=steps.filter(s=>s.status==="pending"&&Number(s.attempt_count||0)>0).length;
  const failed=steps.filter(s=>s.status==="failed").length;
  const blocked=steps.filter(s=>s.status==="blocked").length;
  const cancelled=steps.filter(s=>s.status==="cancelled").length;
  const detail=steps.map(s=>{
   const attempts=Number(s.attempt_count||0)+"/"+Number(s.max_attempts||0);
   const retry=s.status==="pending"&&Number(s.attempt_count||0)>0?" · Retry after: "+fmt(s.run_after):"";
   return '<li><strong>'+api.esc(s.step_key)+'</strong> · '+api.esc(s.action_name)+' · '+api.esc(s.status)+' · Attempts: '+api.esc(attempts)+api.esc(retry)+(s.last_error?' · '+api.esc(s.last_error):'')+'</li>';
  }).join("");
  const actions=(["queued","running"].includes(w.status)?'<button class="secondary-button" data-workflow-action="pause" data-workflow-id="'+api.esc(w.id)+'">Pause</button>':'')+(w.status==="paused"?'<button class="secondary-button" data-workflow-action="resume" data-workflow-id="'+api.esc(w.id)+'">Resume</button>':'')+(["queued","running","paused"].includes(w.status)?'<button class="secondary-button" data-workflow-action="cancel" data-workflow-id="'+api.esc(w.id)+'">Cancel</button>':'');
  return '<article class="data-card"><div><h3>'+api.esc(w.name)+'</h3><p>'+api.esc(w.description||"Internal read-only workflow")+'<br>'+completed+'/'+steps.length+' steps completed · '+active+' processing · '+pending+' pending · '+retryScheduled+' retry scheduled · '+failed+' failed · '+blocked+' blocked · '+cancelled+' cancelled · Updated: '+fmt(w.updated_at)+'</p><details class="job-result"><summary>View workflow steps</summary><ul>'+detail+'</ul></details></div><div class="operation-actions"><span class="status-pill">'+api.esc(w.status)+'</span>'+actions+'</div></article>';
 }).join(""):'<div class="empty-card">No durable workflows saved yet. Ask GiGo to plan an internal read-only workflow first.</div>';
 $("#workflow-list").querySelectorAll("[data-workflow-action]").forEach(b=>b.addEventListener("click",async()=>{
  const action=b.dataset.workflowAction;
  if(action==="cancel"&&!window.confirm("Cancel this workflow? Any read-only step already in progress may finish, but no further step will be claimed."))return;
  b.disabled=true;
  try{await api.request("/api/v1/operations/workflows?id="+encodeURIComponent(b.dataset.workflowId),{method:"PATCH",body:JSON.stringify({action})});await load();}
  catch(e){alert(e.message);b.disabled=false;}
 }));
 renderBackendExecution(jobs,workflows,events);
 $("#schedule-list").innerHTML=schedules.length?schedules.map(s=>'<article class="data-card"><div><h3>'+api.esc(s.name)+'</h3><p>'+api.esc(s.schedule_type)+' · '+api.esc(s.job_type)+' · Next: '+fmt(s.next_run_at)+' · Last run: '+fmt(s.last_run_at)+'</p></div><div class="operation-actions"><span class="status-pill">'+(s.is_enabled?"Enabled":"Paused")+'</span><button class="secondary-button" data-toggle-schedule="'+api.esc(s.id)+'" data-enabled="'+String(!!s.is_enabled)+'">'+(s.is_enabled?"Pause":"Enable")+'</button></div></article>').join(""):'<div class="empty-card">No routines saved yet.</div>';
 $("#schedule-list").querySelectorAll("[data-toggle-schedule]").forEach(b=>b.addEventListener("click",async()=>{b.disabled=true;try{await api.request("/api/v1/operations/schedules?id="+encodeURIComponent(b.dataset.toggleSchedule),{method:"PATCH",body:JSON.stringify({is_enabled:b.dataset.enabled!=="true"})});await load();}catch(e){alert(e.message);b.disabled=false;}}));
 try{
  const health=await api.request("/api/v1/operations/health");
  const titles={ready:"Background scheduler healthy",degraded:"Background scheduler needs attention",not_configured:"Background scheduler not configured",unknown:"Background scheduler status unknown"};
  const details={
   ready:"A recent successful Worker heartbeat is recorded. Last tick: "+fmt(health.last_heartbeat_at)+". Completed "+Number(health.completed_jobs||0)+" job(s); "+Number(health.retried_jobs||0)+" retried and "+Number(health.failed_jobs||0)+" failed.",
   degraded:"The latest scheduler tick failed or its heartbeat is stale. Last tick: "+fmt(health.last_heartbeat_at)+". Review the Worker configuration and recent job activity before relying on scheduled routines.",
   not_configured:"GiGo could not verify the scheduler's required server-side database connection. Check the Worker database secret, database connectivity and whether migration 0056 has been applied.",
   unknown:"The database is reachable, but GiGo has no persisted scheduler heartbeat yet. A Cron declaration alone does not prove the Worker is running."
  };
  $("#scheduler-status-title").textContent=titles[health.status]||titles.unknown;
  const outcome=health.last_outcome?" Last outcome: "+health.last_outcome+".":"";
  const code=health.error_code?" Diagnostic: "+health.error_code+".":"";
  const age=Number.isFinite(Number(health.heartbeat_age_ms))?" Heartbeat age: "+Math.max(0,Math.round(Number(health.heartbeat_age_ms)/1000))+" seconds.":"";
  $("#scheduler-status-detail").textContent=(details[health.status]||details.unknown)+outcome+age+code;
 }catch(e){
  $("#scheduler-status-title").textContent="Scheduler health unavailable";
  $("#scheduler-status-detail").textContent="GiGo could not retrieve its runtime health record. Existing jobs and schedules remain saved; this page will not assume the background runner is healthy.";
 }
 $("#event-list").innerHTML=events.length?events.slice(0,30).map(e=>card(e.title,e.detail||e.event_type+" · "+fmt(e.created_at),e.severity)).join(""):'<div class="empty-card">No operations events recorded yet.</div>';
 $("#notification-list").innerHTML=notices.length?notices.slice(0,30).map(n=>card(n.title,n.body+" · "+fmt(n.created_at),n.status)).join(""):'<div class="empty-card">The in-app notification queue is empty.</div>';
 $("#approval-list").querySelectorAll("[data-decision]").forEach(b=>b.addEventListener("click",async()=>{b.disabled=true;try{await api.request("/api/v1/operations/approvals?id="+encodeURIComponent(b.dataset.id),{method:"PATCH",body:JSON.stringify({status:b.dataset.decision,decision_note:"Owner decision from Operations Centre"})});await load();}catch(e){alert(e.message);b.disabled=false;}}));
}
$("#schedule-form").addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,b=f.querySelector("button"),v=Object.fromEntries(new FormData(f));b.disabled=true;$("#schedule-note").textContent="Saving routine…";let config={};if(v.schedule_type==="interval"){const n=Number(v.timing);if(!Number.isInteger(n)||n<5||n>10080){$("#schedule-note").textContent="Enter an interval from 5 to 10080 minutes.";b.disabled=false;return;}config={interval_minutes:n};}else if(v.schedule_type==="daily"){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(v.timing)){ $("#schedule-note").textContent="Enter daily time in 24-hour format, e.g. 08:00.";b.disabled=false;return;}config={time:v.timing,timezone:"Africa/Lagos"};}else if(v.schedule_type==="weekly"){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(v.timing)){ $("#schedule-note").textContent="Enter time in 24-hour format, e.g. 08:00.";b.disabled=false;return;}config={time:v.timing,timezone:"Africa/Lagos",day_of_week:Number(v.day_of_week)};}try{await api.request("/api/v1/operations/schedules",{method:"POST",body:JSON.stringify({name:v.name.trim(),schedule_type:v.schedule_type,schedule_config:config,job_type:v.job_type,job_input:{task_prompt:v.task_prompt.trim()||("Prepare an internal "+v.job_type.replace(/_/g," ")+" report for the owner.")},is_enabled:true})});f.reset();$("#schedule-note").textContent="Routine saved. The scheduler will dispatch it at its next due time when the deployed Worker is healthy. Check the job queue for its execution result.";await load();}catch(err){$("#schedule-note").textContent=err.message;}finally{b.disabled=false;}});
$("#job-form").addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,b=f.querySelector("button"),v=Object.fromEntries(new FormData(f));b.disabled=true;$("#job-note").textContent="Adding job to the durable queue…";try{await api.request("/api/v1/operations/jobs",{method:"POST",body:JSON.stringify({job_type:v.job_type,input:{task_prompt:v.task_prompt.trim()},idempotency_key:crypto.randomUUID()})});f.reset();$("#job-note").textContent="Job saved. The background runner will pick it up on a scheduler cycle. Refresh the queue to see its status and report.";await load();}catch(err){$("#job-note").textContent=err.message;}finally{b.disabled=false;}});
$("#refresh-operations").addEventListener("click",()=>load().catch(e=>alert(e.message)));
load().catch(e=>{["#approval-list","#schedule-list","#event-list","#notification-list","#job-list"].forEach(s=>$(s).textContent=e.message);});
setInterval(()=>{if(!document.hidden)load().catch(()=>{});},15000);
