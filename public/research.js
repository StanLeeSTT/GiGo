const api=window.GIGO_API;
const status=document.querySelector("#research-status"),list=document.querySelector("#research-list"),detail=document.querySelector("#research-detail");
let selected=null;
const esc=api.esc;
function formData(form){return Object.fromEntries(new FormData(form).entries());}
function safeHttps(value){try{const url=new URL(String(value)),host=url.hostname.toLowerCase();if(url.protocol!=="https:"||url.username||url.password||(url.port&&url.port!=="443")||!host.includes(".")||host==="localhost"||host.endsWith(".localhost")||host.endsWith(".local")||host.endsWith(".internal")||/^[0-9.]+$/.test(host)||host.includes(":"))return null;return url.href;}catch{return null;}}
function showError(error){status.textContent=error?.message||"The research request failed.";}
async function loadRuns(){
 try{const data=await api.request("/api/v1/research/runs");const rows=Array.isArray(data)?data:[];list.innerHTML=rows.length?rows.map(row=>'<button class="module-workbench research-item" data-id="'+esc(row.id)+'"><strong>'+esc(row.title)+'</strong><p>'+esc(row.research_question)+'</p><small>'+esc(row.status)+' · '+esc(new Date(row.created_at).toLocaleDateString())+'</small></button>').join(""):'<p class="welcome-copy">No research briefs yet. Create your first one above.</p>';status.textContent=rows.length+" research brief(s) saved.";list.querySelectorAll("[data-id]").forEach(button=>button.addEventListener("click",()=>selectRun(rows.find(row=>row.id===button.dataset.id))));}
 catch(error){showError(error);}
}
async function selectRun(row){
 selected=row;detail.hidden=false;const exportButton=document.querySelector("#export-research-report");if(exportButton)exportButton.disabled=false;document.querySelector("#selected-title").textContent=row.title;document.querySelector("#selected-question").textContent=row.research_question;
 await loadRelated();
}
async function loadRelated(){
 if(!selected)return;
 try{
 const [sources,opportunities,passages,claims,links]=await Promise.all([
  api.request("/api/v1/research/sources?research_run_id="+encodeURIComponent(selected.id)),
  api.request("/api/v1/research/opportunities?research_run_id="+encodeURIComponent(selected.id)),
  api.request("/api/v1/research/evidence-passages?research_run_id="+encodeURIComponent(selected.id)),
  api.request("/api/v1/research/claims?research_run_id="+encodeURIComponent(selected.id)),
  api.request("/api/v1/research/claim-evidence?research_run_id="+encodeURIComponent(selected.id))
 ]);
 document.querySelector("#source-list").innerHTML=(sources||[]).map(s=>'<article class="module-workbench"><strong>'+esc(s.title)+'</strong><p>'+esc(s.excerpt||"No excerpt saved.")+'</p><a href="'+esc(safeHttps(s.url)||"#")+'" target="_blank" rel="noopener noreferrer">Open source</a><p><small>Evidence status: '+esc(s.evidence_status)+'</small></p><div class="form-actions"><select aria-label="Evidence assessment" data-evidence-status="'+esc(s.id)+'"><option value="unreviewed" '+(s.evidence_status==="unreviewed"?"selected":"")+'>Unreviewed</option><option value="supports" '+(s.evidence_status==="supports"?"selected":"")+'>Supports</option><option value="contradicts" '+(s.evidence_status==="contradicts"?"selected":"")+'>Contradicts</option><option value="context" '+(s.evidence_status==="context"?"selected":"")+'>Context</option><option value="rejected" '+(s.evidence_status==="rejected"?"selected":"")+'>Rejected</option></select><button class="secondary-button" type="button" data-save-evidence="'+esc(s.id)+'">Save assessment</button></div></article>').join("")||'<p class="welcome-copy">No evidence sources saved yet.</p>';
 document.querySelector("#opportunity-list").innerHTML=(opportunities||[]).map(o=>'<div class="module-workbench"><strong>'+esc(o.title)+'</strong><p>'+esc(o.customer_problem)+'</p><small>'+esc(o.status)+'</small></div>').join("")||'<p class="welcome-copy">No opportunities recorded yet.</p>';
 const sourceSelect=document.querySelector("#passage-source");
 sourceSelect.innerHTML=(sources||[]).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.title)+'</option>').join("")||'<option value="">Save a source first</option>';
 document.querySelector("#passage-list").innerHTML=(passages||[]).map(p=>'<article class="module-workbench"><p>'+esc(p.passage_text)+'</p><small>'+esc(p.locator_type)+' '+esc(p.locator_value||"")+' · '+esc(p.extraction_method)+' · '+esc(p.review_status)+'</small></article>').join("")||'<p class="welcome-copy">No exact passages saved yet.</p>';
 document.querySelector("#claim-list").innerHTML=(claims||[]).map(c=>'<article class="module-workbench"><p>'+esc(c.claim_text)+'</p><small>'+esc(c.claim_type)+' · verification: '+esc(c.verification_status)+' · confidence: '+esc(c.confidence??"not set")+'</small><div class="form-actions"><select aria-label="Claim verification status" data-claim-status="'+esc(c.id)+'">'+["unverified","supported","mixed","contradicted","insufficient_evidence"].map(v=>'<option value="'+v+'" '+(c.verification_status===v?"selected":"")+'>'+v.replaceAll("_"," ")+'</option>').join("")+'</select><input type="number" min="0" max="100" step="0.01" placeholder="Confidence 0–100" value="'+esc(c.confidence??"")+'" data-claim-confidence="'+esc(c.id)+'"><button class="secondary-button" type="button" data-save-claim="'+esc(c.id)+'">Save review</button></div></article>').join("")||'<p class="welcome-copy">No claims recorded yet.</p>';
 document.querySelector("#link-claim").innerHTML=(claims||[]).map(c=>'<option value="'+esc(c.id)+'">'+esc(c.claim_text.slice(0,120))+'</option>').join("");
 document.querySelector("#link-passage").innerHTML=(passages||[]).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.passage_text.slice(0,120))+'</option>').join("");
 document.querySelector("#claim-evidence-list").innerHTML=(links||[]).map(link=>'<p class="welcome-copy">'+esc(link.relationship)+' · claim '+esc(link.claim_id)+' ↔ passage '+esc(link.passage_id)+'</p>').join("")||'<p class="welcome-copy">No claim/evidence links yet.</p>';
 const docs=await api.request("/api/v1/research/documents?research_run_id="+encodeURIComponent(selected.id));
 document.querySelector("#research-document-list").innerHTML=(docs||[]).map(doc=>'<article class="module-workbench"><strong>'+esc(doc.original_filename)+'</strong><p>'+esc(doc.content_type)+' · '+esc(Math.ceil(doc.byte_size/1024))+' KB · '+esc(doc.ingestion_status)+'</p><small>SHA-256: '+esc(doc.content_sha256)+'</small><div class="form-actions"><button class="secondary-button" type="button" data-download-document="'+esc(doc.id)+'" data-filename="'+esc(doc.original_filename)+'">Download file</button><button class="secondary-button" type="button" data-extract-document="'+esc(doc.id)+'" '+(!["text/plain","text/html","text/csv"].includes(doc.content_type)?"disabled":"")+'>Extract evidence</button></div></article>').join("")||'<p class="welcome-copy">No private documents uploaded yet.</p>';
 }catch(error){showError(error);}
}

const exportReportButton=document.querySelector("#export-research-report");
if(exportReportButton) exportReportButton.addEventListener("click",async()=>{
 if(!selected)return;
 exportReportButton.disabled=true;status.textContent="Assembling evidence-backed report…";
 try{
  const response=await api.request("/api/v1/research/report?research_run_id="+encodeURIComponent(selected.id));
  const report=response?.data;
  if(!report?.run)throw new Error("Research report was empty.");
  const lines=["# "+report.run.title,"","**Generated:** "+report.generated_at,"","## Research question",report.run.research_question||"Not recorded","","## Scope",report.run.market_scope||"Not specified","","## Summary",report.run.summary||"Not recorded","","## Findings",report.run.findings||"Not recorded","","## Methodology",report.run.methodology||"Not recorded","","## Claims"];
  (report.claims||[]).forEach((claim,index)=>{
   lines.push("",(index+1)+". **"+claim.verification_status.toUpperCase()+"** — "+claim.claim_text);
   lines.push("   - Type: "+claim.claim_type+" | Confidence: "+(claim.confidence??"not assessed"));
   if(claim.reviewer_note)lines.push("   - Reviewer note: "+claim.reviewer_note);
   const related=(report.claim_evidence||[]).filter(link=>link.claim_id===claim.id);
   related.forEach(link=>{
    const passage=(report.passages||[]).find(item=>item.id===link.passage_id);
    const source=passage&&(report.sources||[]).find(item=>item.id===passage.research_source_id);
    lines.push("   - "+link.relationship.toUpperCase()+": "+(source?.title||"Unknown source")+" — "+(passage?.locator_type||"unspecified")+" "+(passage?.locator_value||""));
   });
  });
  lines.push("","## Sources");
  (report.sources||[]).forEach((source,index)=>lines.push("",(index+1)+". ["+source.title+"]("+source.url+") — "+(source.publisher||"Publisher not recorded")+" | review: "+source.evidence_status));
  lines.push("","## Exact evidence passages");
  (report.passages||[]).forEach((passage,index)=>{
   const source=(report.sources||[]).find(item=>item.id===passage.research_source_id);
   lines.push("",(index+1)+". **"+(source?.title||"Unknown source")+"** ("+passage.locator_type+" "+(passage.locator_value||"")+")","> "+passage.passage_text.replace(/\n/g,"\n> "));
   lines.push("Review: "+passage.review_status+" | Extraction: "+passage.extraction_method);
  });
  lines.push("","## Opportunities");
  (report.opportunities||[]).forEach((opportunity,index)=>lines.push("",(index+1)+". **"+opportunity.title+"**",opportunity.customer_problem,"Target: "+(opportunity.target_customer||"Not specified"),"Solution: "+(opportunity.proposed_solution||"Not specified"),"Revenue model: "+(opportunity.revenue_model||"Not specified"),"Validation: "+(Array.isArray(opportunity.validation_steps)?opportunity.validation_steps.join("; "):"Not recorded"),"Status: "+opportunity.status));
  lines.push("","---",report.verification_notice,"");
  const blob=new Blob([lines.join("\n")],{type:"text/markdown;charset=utf-8"});
  const objectUrl=URL.createObjectURL(blob),link=document.createElement("a");
  link.href=objectUrl;link.download="gigo-research-"+selected.id+".md";link.click();URL.revokeObjectURL(objectUrl);
  status.textContent="Evidence report exported. Check claim statuses before relying on conclusions.";
 }catch(error){showError(error);}
 finally{exportReportButton.disabled=false;}
});

document.querySelector("#research-form").addEventListener("submit",async event=>{
 event.preventDefault();const form=event.currentTarget;const data=formData(form);status.textContent="Saving research brief…";
 try{const result=await api.request("/api/v1/research/runs",{method:"POST",body:JSON.stringify(data)});form.reset();status.textContent="Research brief saved.";await 
document.querySelector("#passage-form").addEventListener("submit",async event=>{
 event.preventDefault();if(!selected)return;const form=event.currentTarget;const data=formData(form);status.textContent="Saving exact evidence passage…";
 try{await api.request("/api/v1/research/evidence-passages",{method:"POST",body:JSON.stringify({...data,research_run_id:selected.id})});form.reset();status.textContent="Passage saved as unreviewed evidence.";await loadRelated();}
 catch(error){showError(error);}
});
document.querySelector("#claim-form").addEventListener("submit",async event=>{
 event.preventDefault();if(!selected)return;const form=event.currentTarget;const data=formData(form);status.textContent="Saving claim…";
 try{await api.request("/api/v1/research/claims",{method:"POST",body:JSON.stringify({...data,research_run_id:selected.id,verification_status:"unverified"})});form.reset();status.textContent="Claim saved as unverified.";await loadRelated();}
 catch(error){showError(error);}
});
document.querySelector("#claim-evidence-form").addEventListener("submit",async event=>{
 event.preventDefault();if(!selected)return;const data=formData(event.currentTarget);status.textContent="Linking evidence…";
 try{await api.request("/api/v1/research/claim-evidence",{method:"POST",body:JSON.stringify({...data,research_run_id:selected.id})});status.textContent="Evidence linked.";await loadRelated();}
 catch(error){showError(error);}
});
document.querySelector("#claim-list").addEventListener("click",async event=>{
 const button=event.target.closest("[data-save-claim]");if(!button)return;const id=button.dataset.saveClaim;
 const select=document.querySelector('[data-claim-status="'+CSS.escape(id)+'"]'),confidence=document.querySelector('[data-claim-confidence="'+CSS.escape(id)+'"]');
 if(!select)return;const body={verification_status:select.value};
 if(confidence?.value!==""){const n=Number(confidence.value);if(!Number.isFinite(n)||n<0||n>100){showError(new Error("Confidence must be between 0 and 100."));return;}body.confidence=n;}
 button.disabled=true;
 try{await api.request("/api/v1/research/claims?id="+encodeURIComponent(id),{method:"PATCH",body:JSON.stringify(body)});status.textContent="Claim review saved. Verification is an owner assessment, not automatic fact-checking.";await loadRelated();}
 catch(error){showError(error);}
 finally{button.disabled=false;}
});

loadRuns();if(result?.[0])await selectRun(result[0]);}
 catch(error){showError(error);}
});

document.querySelector("#research-document-form").addEventListener("submit",async event=>{
 event.preventDefault();if(!selected)return;
 const form=event.currentTarget,file=form.querySelector('input[type="file"]').files[0];
 if(!file)return;
 const data=new FormData();data.append("research_run_id",selected.id);data.append("file",file);
 const button=form.querySelector("button");button.disabled=true;status.textContent="Uploading private research document…";
 try{await api.request("/api/v1/research/documents",{method:"POST",body:data});form.reset();status.textContent="Private document uploaded and hashed. Extraction is a separate step.";await loadRelated();}
 catch(error){showError(error);}
 finally{button.disabled=false;}
});


document.querySelector("#research-document-list").addEventListener("click",async event=>{
 const button=event.target.closest("[data-download-document]");if(!button)return;
 button.disabled=true;
 try{await api.download("/api/v1/research/documents?id="+encodeURIComponent(button.dataset.downloadDocument),button.dataset.filename||"research-document");}
 catch(error){showError(error);}
 finally{button.disabled=false;}
});

document.querySelector("#research-document-list").addEventListener("click",async event=>{
 const button=event.target.closest("[data-extract-document]");if(!button||!selected)return;
 const documentId=button.dataset.extractDocument;button.disabled=true;status.textContent="Verifying and extracting private document…";
 try{
  const result=await api.request("/api/v1/research/documents/extract",{method:"POST",body:JSON.stringify({document_id:documentId})});
  const data=result?.data||{};
  status.textContent="Saved "+(data.passages_saved||0)+" unreviewed evidence passage(s). Claim verification was not performed.";
  await loadRelated();
 }catch(error){showError(error);}
 finally{button.disabled=false;}
});

document.querySelector("#source-form").addEventListener("submit",async event=>{
 event.preventDefault();if(!selected)return;const form=event.currentTarget;const data=formData(form);status.textContent="Saving evidence source…";
 try{await api.request("/api/v1/research/sources",{method:"POST",body:JSON.stringify({...data,research_run_id:selected.id,source_type:"web"})});form.reset();status.textContent="Evidence source saved.";await loadRelated();}
 catch(error){showError(error);}
});

document.querySelector("#source-list").addEventListener("click",async event=>{
 const button=event.target.closest("[data-save-evidence]");if(!button||!selected)return;
 const sourceId=button.dataset.saveEvidence,select=document.querySelector('[data-evidence-status="'+CSS.escape(sourceId)+'"]');
 if(!select)return;button.disabled=true;
 try{await api.request("/api/v1/research/sources?id="+encodeURIComponent(sourceId),{method:"PATCH",body:JSON.stringify({evidence_status:select.value})});status.textContent="Evidence assessment saved. This is your review label, not an automatic fact-check.";await loadRelated();}
 catch(error){showError(error);}
 finally{button.disabled=false;}
});
document.querySelector("#opportunity-form").addEventListener("submit",async event=>{
 event.preventDefault();if(!selected)return;const form=event.currentTarget;const data=formData(form);data.validation_steps=data.validation_steps.split("\n").map(v=>v.trim()).filter(Boolean);
 status.textContent="Saving opportunity…";
 try{await api.request("/api/v1/research/opportunities",{method:"POST",body:JSON.stringify({...data,research_run_id:selected.id})});form.reset();status.textContent="Opportunity saved.";await loadRelated();}
 catch(error){showError(error);}
});
loadRuns();

async function loadMaxun(){
 const state=document.querySelector("#maxun-state"),message=document.querySelector("#maxun-message"),container=document.querySelector("#maxun-robots");
 if(!state||!message||!container)return;
 try{
  const status=await api.request("/api/v1/integrations/maxun/status");
  const info=status?.data||{};
  state.textContent=info.connected?"Maxun connected":"Maxun not connected";
  message.textContent=info.message||"Maxun connection status unavailable.";
  if(!info.connected){container.innerHTML='<p class="welcome-copy">After Maxun is deployed, connect its HTTPS backend URL and API key to the GiGo Cloudflare Worker. No collection runs can start before that connection is verified.</p>';return;}
  const response=await api.request("/api/v1/integrations/maxun/robots");
  let robots=response?.data;
  if(robots&&typeof robots==="object"&&!Array.isArray(robots))robots=robots.data||robots.robots||[];
  if(!Array.isArray(robots))robots=[];
  container.innerHTML=robots.length?robots.map(robot=>{
   const id=String(robot.id||"");const name=String(robot.name||robot.title||"Unnamed robot");
   return '<div class="module-workbench"><strong>'+esc(name)+'</strong><p>'+esc(robot.type||"collection robot")+' · '+esc(robot.status||"unknown")+'</p><button class="secondary-button" data-maxun-run="'+esc(id)+'" '+(!id?'disabled':'')+'>Run robot</button><small class="maxun-run-status" data-maxun-result="'+esc(id)+'"></small></div>';
  }).join(""):'<p class="welcome-copy">Maxun is connected, but no collection robots exist yet. Create a robot in the Maxun dashboard first.</p>';
  container.querySelectorAll("[data-maxun-run]").forEach(button=>button.addEventListener("click",async()=>{
   const id=button.dataset.maxunRun;const result=container.querySelector('[data-maxun-result="'+CSS.escape(id)+'"]');
   button.disabled=true;if(result)result.textContent="Starting collection…";
   try{await api.request("/api/v1/integrations/maxun/robots/"+encodeURIComponent(id)+"/runs",{method:"POST"});if(result)result.textContent="Run accepted by Maxun. Refresh this panel later to inspect its status."; }
   catch(error){if(result)result.textContent=error?.message||"Could not start the run.";}
   finally{button.disabled=false;}
  }));
 }catch(error){state.textContent="Maxun status unavailable";message.textContent=error?.message||"Could not check the collection service.";}
}
loadMaxun();

// Owner-controlled GiGo collection workflow. Only verified, connected providers
// with a registered batch adapter are offered for the public-page metadata actor.
const collectionStatus=document.querySelector("#collection-status");
const collectionProvider=document.querySelector("#collection-provider");
const collectionProviderNote=document.querySelector("#collection-provider-note");
const collectionRunList=document.querySelector("#collection-run-list");
const collectionItemList=document.querySelector("#collection-item-list");
const collectionForm=document.querySelector("#collection-form");
const collectionProviderRegistration=document.querySelector("#collection-provider-registration");
let collectionRuns=[];
let selectedCollectionRunId=null;
const supportedBatchProviders=new Set(["gigo_safe_http_batch","apify","decodo"]);
function collectionCounters(run){
 const counters=run.counters&&typeof run.counters==="object"?run.counters:{};
 return ["pages","items","requests"].map(key=>key+": "+Number(counters[key]||0)).join(" · ");
}
async function loadCollectionProviders(){
 const providers=await api.request("/api/v1/collection/providers");
 const rows=Array.isArray(providers)?providers:[];
 const ready=rows.filter(row=>supportedBatchProviders.has(row.provider_key)&&row.status==="healthy"&&Array.isArray(row.capabilities)&&row.capabilities.includes("web_fetch"));
 collectionProvider.innerHTML=ready.length?ready.map(row=>'<option value="'+esc(row.provider_key)+'">'+esc(row.display_name||row.provider_key)+' · healthy</option>').join(""):'<option value="">No verified provider is ready</option>';
 collectionProvider.disabled=ready.length===0;
 collectionProviderRegistration?.querySelectorAll("[data-register-collection-provider]").forEach(button=>{
  button.hidden=rows.some(row=>row.provider_key===button.dataset.registerCollectionProvider);
 });
 if(!rows.length){
  collectionProviderNote.textContent="Register one or more providers. Registration stores no API keys. Add any required GitHub Actions secrets, enable the provider's monthly quota in Settings, then run the manual health check.";
 }else{
  const status=rows.filter(row=>supportedBatchProviders.has(row.provider_key)).map(row=>(row.display_name||row.provider_key)+": "+row.status).join(" · ");
  collectionProviderNote.textContent=status+". Only healthy providers appear in the run selector. Apify/Decodo require their GitHub Actions secret and an enabled monthly quota; the Decodo credential check uses one API request.";
 }
}
async function loadCollectionItems(runId){
 selectedCollectionRunId=runId;
 collectionItemList.innerHTML='<p class="welcome-copy">Loading saved collection records…</p>';
 try{
  const items=await api.request("/api/v1/collection/items?run_id="+encodeURIComponent(runId));
  collectionItemList.innerHTML=(items||[]).map(item=>{
   const record=item.record&&typeof item.record==="object"?item.record:{};
   const source=safeHttps(item.source_url||record.url);
   return '<article class="module-workbench"><strong>'+esc(record.title||item.source_url||item.item_key)+'</strong><p>'+esc(record.description||record.url||"Collected public page metadata.")+'</p>'+(source?'<a href="'+esc(source)+'" target="_blank" rel="noopener noreferrer">Open source page</a>':'')+'<small>'+esc(item.source_platform||"web")+' · '+esc(item.access_method)+' · '+esc(item.collected_at||item.observed_at||"time not recorded")+'</small><details><summary>View stored record</summary><pre>'+esc(JSON.stringify(record,null,2))+'</pre></details></article>';
  }).join("")||'<p class="welcome-copy">No records have been saved for this run yet.</p>';
 }catch(error){collectionItemList.textContent=error.message||"Could not load collection records.";}
}
async function loadCollectionRuns(){
 try{
  collectionRuns=await api.request("/api/v1/collection/runs")||[];
  collectionRunList.innerHTML=collectionRuns.length?collectionRuns.slice(0,20).map(run=>{
   const cancellable=["queued","running","waiting_for_quota","waiting_for_worker"].includes(run.status);
   const failure=run.error&&typeof run.error==="object"?run.error.message:null;
   return '<article class="module-workbench"><div class="workbench-state"><span class="state-dot"></span><small>'+esc(run.status)+'</small></div><h3>'+esc(run.actor_key||"Collection run")+'</h3><p>'+esc(run.provider_key||"Provider unknown")+' · '+esc(new Date(run.created_at).toLocaleString())+'</p><small>'+esc(collectionCounters(run))+'</small>'+(failure?'<p class="risk-label">'+esc(failure)+'</p>':'')+'<div class="form-actions"><button class="secondary-button" type="button" data-collection-view="'+esc(run.id)+'">View records</button>'+(cancellable?'<button class="secondary-button" type="button" data-collection-cancel="'+esc(run.id)+'">Cancel run</button>':'')+'</div></article>';
  }).join(""):'<p class="welcome-copy">No collection runs yet. Register and verify a provider to start a safe public-page collection.</p>';
 }catch(error){collectionRunList.textContent=error.message||"Could not load collection runs.";}
}
collectionRunList?.addEventListener("click",async event=>{
 const view=event.target.closest("[data-collection-view]");
 if(view){view.disabled=true;await loadCollectionItems(view.dataset.collectionView);view.disabled=false;return;}
 const cancel=event.target.closest("[data-collection-cancel]");
 if(!cancel)return;
 cancel.disabled=true;
 try{
  await api.request("/api/v1/collection/runs/"+encodeURIComponent(cancel.dataset.collectionCancel)+"/cancel",{method:"POST",body:JSON.stringify({})});
  collectionStatus.textContent="Cancellation requested. An active worker will acknowledge it safely.";
  await loadCollectionRuns();
 }catch(error){collectionStatus.textContent=error.message||"Could not cancel the collection run.";cancel.disabled=false;}
});
collectionProviderRegistration?.addEventListener("click",async event=>{
 const button=event.target.closest("[data-register-collection-provider]");
 if(!button)return;
 const providerKey=button.dataset.registerCollectionProvider;
 button.disabled=true;collectionStatus.textContent="Registering "+providerKey+" without storing credentials…";
 try{
  const result=await api.request("/api/v1/collection/providers/register",{method:"POST",body:JSON.stringify({provider_key:providerKey})});
  collectionStatus.textContent=result?.data?.next_step||"Provider registered. Complete the separate health check before use.";
  await loadCollectionProviders();
 }catch(error){collectionStatus.textContent=error.message||"Could not register the provider.";button.disabled=false;}
});
collectionForm?.addEventListener("submit",async event=>{
 event.preventDefault();
 const form=event.currentTarget,button=form.querySelector('button[type="submit"]');
 const raw=Object.fromEntries(new FormData(form).entries());
 const urls=String(raw.urls||"").split(/\r?\n/).map(value=>value.trim()).filter(Boolean);
 const maxPages=Number(raw.max_pages);
 if(urls.length<1||urls.length>10||!Number.isInteger(maxPages)||maxPages<1||maxPages>10){collectionStatus.textContent="Provide 1–10 unique HTTPS URLs and a page limit from 1 to 10.";return;}
 if(urls.some(url=>!safeHttps(url))){collectionStatus.textContent="Every collection URL must use HTTPS and must not contain embedded credentials.";return;}
 button.disabled=true;collectionStatus.textContent="Checking provider capability and permissions…";
 try{
  const actorInput={urls,max_pages:maxPages};
  const plan=await api.request("/api/v1/collection/plan",{method:"POST",body:JSON.stringify({actor_key:"public_page_metadata",actor_input:actorInput})});
  const chosen=String(raw.provider_key||plan?.selected_provider?.providerKey||"");
  const candidate=(plan?.candidates||[]).find(item=>item.providerKey===chosen);
  if(!candidate?.ready){throw new Error(candidate?.reason||plan?.reason||"No connected, healthy provider is ready for this collection.");}
  const created=await api.request("/api/v1/collection/runs",{method:"POST",body:JSON.stringify({actor_key:"public_page_metadata",provider_key:chosen,actor_input:actorInput,dataset_name:String(raw.dataset_name||"").trim()})});
  collectionStatus.textContent=created?.note||"Collection run queued. Refresh the run list to inspect progress.";
  if(created?.dispatch_status==="not_configured")collectionStatus.textContent+=" Automatic dispatch is not configured; the run remains queued.";
  if(created?.dispatch_status==="failed")collectionStatus.textContent+=" GitHub dispatch failed; the run remains queued.";
  await loadCollectionRuns();
  if(created?.run_id)await loadCollectionItems(created.run_id);
 }catch(error){collectionStatus.textContent=error.message||"Could not start the collection run.";}
 finally{button.disabled=false;}
});
document.querySelector("#refresh-collection")?.addEventListener("click",async()=>{
 const button=document.querySelector("#refresh-collection");button.disabled=true;
 try{await Promise.all([loadCollectionProviders(),loadCollectionRuns()]);collectionStatus.textContent="Collection providers and runs refreshed.";}
 catch(error){collectionStatus.textContent=error.message||"Could not refresh collection data.";}
 finally{button.disabled=false;}
});
(async()=>{
 try{await loadCollectionProviders();await loadCollectionRuns();collectionStatus.textContent="Collection workspace connected. Only owner-configured, healthy providers can run.";}
 catch(error){collectionStatus.textContent=error.message||"Collection workspace is unavailable. Confirm collection migrations are applied.";}
})();
