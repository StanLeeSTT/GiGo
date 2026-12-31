const api=window.GIGO_API;
const status=document.querySelector("#research-status"),list=document.querySelector("#research-list"),detail=document.querySelector("#research-detail");
let selected=null;
const esc=api.esc;
const RESEARCH_RUN_ID_PATTERN=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function getResearchRunId(row){
 const candidates=[row?.id,row?.research_run_id,row?.run_id];
 return candidates.find(value=>typeof value==="string"&&RESEARCH_RUN_ID_PATTERN.test(value))||"";
}
function formData(form){return Object.fromEntries(new FormData(form).entries());}
function safeHttps(value){try{const url=new URL(String(value)),host=url.hostname.toLowerCase();if(url.protocol!=="https:"||url.username||url.password||(url.port&&url.port!=="443")||!host.includes(".")||host==="localhost"||host.endsWith(".localhost")||host.endsWith(".local")||host.endsWith(".internal")||/^[0-9.]+$/.test(host)||host.includes(":"))return null;return url.href;}catch{return null;}}
function showError(error){status.textContent=error?.message||"The research request failed.";}
async function loadRuns(){
 try{const data=await api.request("/api/v1/research/runs");const rows=Array.isArray(data)?data:[];list.innerHTML=rows.length?rows.map(row=>'<button class="module-workbench research-item" data-id="'+esc(row.id)+'"><strong>'+esc(row.title)+'</strong><p>'+esc(row.research_question)+'</p><small>'+esc(row.status)+' · '+esc(new Date(row.created_at).toLocaleDateString())+'</small></button>').join(""):'<p class="welcome-copy">No research briefs yet. Create your first one above.</p>';status.textContent=rows.length+" research brief(s) saved.";list.querySelectorAll("[data-id]").forEach(button=>button.addEventListener("click",()=>selectRun(rows.find(row=>row.id===button.dataset.id))));}
 catch(error){showError(error);}
}
async function selectRun(row){
 const runId=getResearchRunId(row);
 if(!runId){
  selected=null;detail.hidden=true;
  status.textContent="This saved research brief did not return a valid run ID. Refresh the Research page and select the brief again. No upload was sent.";
  return;
 }
 selected={...row,id:runId};updateResearchUploadReadiness();detail.hidden=false;const exportButton=document.querySelector("#export-research-report");if(exportButton)exportButton.disabled=false;["#export-research-json","#export-research-csv","#print-research-report"].forEach(selector=>{const button=document.querySelector(selector);if(button)button.disabled=false;});document.querySelector("#selected-title").textContent=row.title;document.querySelector("#selected-question").textContent=row.research_question;
 await loadRelated();
}
async function loadResearchDocuments(){
 if(!selected)return [];
 const docs=await api.request("/api/v1/research/documents?research_run_id="+encodeURIComponent(selected.id));
 document.querySelector("#research-document-list").innerHTML=(docs||[]).map(doc=>'<article class="module-workbench"><strong>'+esc(doc.original_filename)+'</strong><p>'+esc(doc.content_type)+' · '+esc(Math.ceil(doc.byte_size/1024))+' KB · '+esc(doc.ingestion_status)+'</p><small>SHA-256: '+esc(doc.content_sha256)+'</small><div class="form-actions"><button class="secondary-button" type="button" data-open-document="'+esc(doc.id)+'">Open document</button><button class="secondary-button" type="button" data-download-document="'+esc(doc.id)+'" data-filename="'+esc(doc.original_filename)+'">Download file</button><button class="secondary-button" type="button" data-extract-document="'+esc(doc.id)+'" '+(!["text/plain","text/html","text/csv","application/pdf"].includes(String(doc.content_type||"").toLowerCase().split(";")[0].trim())?"disabled":"")+' >Extract evidence</button><button class="secondary-button" type="button" data-delete-document="'+esc(doc.id)+'">Delete file</button></div></article>').join("")||'<p class="welcome-copy">No private documents uploaded yet.</p>';
 return docs||[];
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
 document.querySelector("#passage-list").innerHTML=(passages||[]).map(p=>'<article class="module-workbench"><p>'+esc(p.passage_text)+'</p><small>'+esc(p.locator_type)+' '+esc(p.locator_value||"")+' · '+esc(p.extraction_method)+' · '+esc(p.review_status)+'</small><div class="form-actions"><select aria-label="Passage review status" data-passage-review="'+esc(p.id)+'">'+["unreviewed","relevant","irrelevant","disputed"].map(v=>'<option value="'+v+'" '+(p.review_status===v?"selected":"")+'>'+v+'</option>').join("")+'</select><button class="secondary-button" type="button" data-save-passage-review="'+esc(p.id)+'">Save passage review</button></div></article>').join("")||'<p class="welcome-copy">No exact passages saved yet.</p>';
 document.querySelector("#claim-list").innerHTML=(claims||[]).map(c=>'<article class="module-workbench"><p>'+esc(c.claim_text)+'</p><small>'+esc(c.claim_type)+' · verification: '+esc(c.verification_status)+' · confidence: '+esc(c.confidence??"not set")+'</small><small>Mark linked passages relevant first before choosing supported, mixed or contradicted.</small><div class="form-actions"><select aria-label="Claim verification status" data-claim-status="'+esc(c.id)+'">'+["unverified","supported","mixed","contradicted","insufficient_evidence"].map(v=>'<option value="'+v+'" '+(c.verification_status===v?"selected":"")+'>'+v.replaceAll("_"," ")+'</option>').join("")+'</select><input type="number" min="0" max="100" step="0.01" placeholder="Confidence 0–100" value="'+esc(c.confidence??"")+'" data-claim-confidence="'+esc(c.id)+'"><button class="secondary-button" type="button" data-save-claim="'+esc(c.id)+'">Save review</button></div></article>').join("")||'<p class="welcome-copy">No claims recorded yet.</p>';
 document.querySelector("#link-claim").innerHTML=(claims||[]).map(c=>'<option value="'+esc(c.id)+'">'+esc(c.claim_text.slice(0,120))+'</option>').join("");
 document.querySelector("#link-passage").innerHTML=(passages||[]).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.passage_text.slice(0,120))+'</option>').join("");
 document.querySelector("#claim-evidence-list").innerHTML=(links||[]).map(link=>'<p class="welcome-copy">'+esc(link.relationship)+' · claim '+esc(link.claim_id)+' ↔ passage '+esc(link.passage_id)+'</p>').join("")||'<p class="welcome-copy">No claim/evidence links yet.</p>';
 await loadResearchDocuments();
 return passages||[];
 }catch(error){showError(error);return null;}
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
 try{
  const result=await api.request("/api/v1/research/runs",{method:"POST",body:JSON.stringify(data)});
  form.reset();status.textContent="Research brief saved.";
  await loadRuns();
  if(result?.[0])await selectRun(result[0]);
 }catch(error){showError(error);}
});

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
document.querySelector("#passage-list").addEventListener("click",async event=>{
 const button=event.target.closest("[data-save-passage-review]");if(!button)return;const id=button.dataset.savePassageReview;
 const select=document.querySelector('[data-passage-review="'+CSS.escape(id)+'"]');if(!select)return;button.disabled=true;
 try{await api.request("/api/v1/research/evidence-passages?id="+encodeURIComponent(id),{method:"PATCH",body:JSON.stringify({review_status:select.value})});status.textContent="Passage review saved. Only passages marked relevant can support a verification decision.";await loadRelated();}
 catch(error){showError(error);}
 finally{button.disabled=false;}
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



const researchDocumentInput=document.querySelector("#research-document-file");
function updateResearchUploadReadiness(){
 const file=researchDocumentInput?.files?.[0],button=document.querySelector("#research-document-submit"),briefState=document.querySelector("#research-document-brief-state");
 const ready=Boolean(selected&&getResearchRunId(selected)&&file&&file.size>0&&file.size<=5*1024*1024);
 if(button){button.disabled=!ready;button.textContent=ready?"Upload "+file.name:"Choose a brief and file first";}
 if(briefState)briefState.textContent=selected?"Selected brief: "+(selected.title||"Research brief")+" · ID verified. Choose a file, then upload.":"Step 1: select a saved research brief above. Step 2: choose a file below.";
}
if(researchDocumentInput)researchDocumentInput.addEventListener("change",()=>{
 const file=researchDocumentInput.files?.[0],selection=document.querySelector("#research-document-selection");
 if(selection)selection.textContent=file?("Selected: "+file.name+" · "+Math.max(1,Math.ceil(file.size/1024))+" KB"):"No file selected.";
 updateResearchUploadReadiness();
});
updateResearchUploadReadiness();
const researchDocumentForm=document.querySelector("#research-document-form");
if(researchDocumentForm)researchDocumentForm.addEventListener("submit",async event=>{
 event.preventDefault();
 const uploadStatus=document.querySelector("#research-document-status");
 if(!selected){const error="First select a saved research brief above. The upload button stays disabled until a brief and file are selected.";if(uploadStatus)uploadStatus.textContent=error;showError(new Error(error));updateResearchUploadReadiness();return;}
 const form=event.currentTarget,file=form.querySelector('input[type="file"]').files[0];
 const runId=getResearchRunId(selected);
 if(!runId){const error="The selected research brief has no valid run ID. Refresh the page and select the saved brief again. No file was uploaded.";if(uploadStatus)uploadStatus.textContent=error;showError(new Error(error));return;}
 if(!file){const error="Choose a file from your device before uploading.";if(uploadStatus)uploadStatus.textContent=error;showError(new Error(error));return;}
 if(file.size<1||file.size>5*1024*1024){const error="Choose a file between 1 byte and 5 MiB.";if(uploadStatus)uploadStatus.textContent=error;showError(new Error(error));return;}
 const data=new FormData();data.append("research_run_id",runId);data.append("file",file);
 const button=form.querySelector("button");button.disabled=true;
 const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),60000);
 if(uploadStatus)uploadStatus.textContent="Uploading "+file.name+"… Keep this page open. GiGo will confirm the result here.";
 status.textContent="Uploading "+file.name+" to the selected research brief…";
 try{
  await api.request("/api/v1/research/documents",{method:"POST",body:data,signal:controller.signal});
  form.reset();const selection=document.querySelector("#research-document-selection");if(selection)selection.textContent="No file selected.";updateResearchUploadReadiness();
  if(uploadStatus)uploadStatus.textContent="Upload confirmed. "+file.name+" is saved privately; extraction is a separate step.";
  status.textContent="Private document uploaded and hashed.";
  await loadRelated();
 }catch(error){
  const timedOut=error?.name==="AbortError";
  if(uploadStatus)uploadStatus.textContent=timedOut?"The upload response timed out. Checking whether GiGo saved the file…":(error?.message||"The upload failed.");
  try{
   const docs=await loadResearchDocuments();
   const saved=(docs||[]).find(doc=>doc.original_filename===file.name&&Number(doc.byte_size)===file.size);
   if(saved){
    if(uploadStatus)uploadStatus.textContent="Upload appears in your private documents: "+file.name+". The server response was interrupted, but the saved file is listed below.";
    status.textContent="Private document found after upload response interruption.";
   }else if(uploadStatus){
    uploadStatus.textContent=timedOut?"GiGo did not confirm the upload within 60 seconds, and the file is not listed. Check your connection and try again.":"Upload failed: "+(error?.message||"Unknown error")+". The file is not listed as saved.";
   }
  }catch(checkError){
   if(uploadStatus)uploadStatus.textContent="Upload could not be confirmed, and the document list could not be refreshed: "+(checkError?.message||"Please reload this brief and check before retrying.");
  }
  showError(error);
 }finally{clearTimeout(timeout);updateResearchUploadReadiness();}
});

document.querySelector("#research-document-list").addEventListener("click",async event=>{
 const button=event.target.closest("[data-delete-document]");if(!button)return;
 if(!window.confirm("Permanently delete this private research document?"))return;
 button.disabled=true;status.textContent="Deleting private research document…";
 try{await api.request("/api/v1/research/documents?id="+encodeURIComponent(button.dataset.deleteDocument),{method:"DELETE"});status.textContent="Private research document deleted.";await loadRelated();}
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

let activeDocumentObjectUrl=null,activeResearchDocument=null;
const documentViewer=document.querySelector("#research-document-viewer");
const documentViewerBody=document.querySelector("#research-document-viewer-body");
const documentViewerStatus=document.querySelector("#research-document-viewer-status");
const documentViewerTitle=document.querySelector("#research-document-viewer-title");
const documentViewerDownload=document.querySelector("#research-document-viewer-download");
function closeResearchDocumentViewer(){
 if(activeDocumentObjectUrl){URL.revokeObjectURL(activeDocumentObjectUrl);activeDocumentObjectUrl=null;}
 activeResearchDocument=null;documentViewerBody.replaceChildren();documentViewer.close();
}
document.querySelector("#research-document-viewer-close").addEventListener("click",closeResearchDocumentViewer);
documentViewer.addEventListener("click",event=>{if(event.target===documentViewer)closeResearchDocumentViewer();});
documentViewer.addEventListener("close",()=>{if(activeDocumentObjectUrl){URL.revokeObjectURL(activeDocumentObjectUrl);activeDocumentObjectUrl=null;}activeResearchDocument=null;documentViewerBody.replaceChildren();});
documentViewerDownload.addEventListener("click",async()=>{
 if(!activeResearchDocument)return;
 documentViewerDownload.disabled=true;
 try{await api.download("/api/v1/research/documents?id="+encodeURIComponent(activeResearchDocument.id),activeResearchDocument.original_filename||"research-document");}
 catch(error){documentViewerStatus.textContent=error?.message||"The original file could not be downloaded.";}
 finally{documentViewerDownload.disabled=false;}
});
document.querySelector("#research-document-list").addEventListener("click",async event=>{
 const button=event.target.closest("[data-open-document]");if(!button)return;
 button.disabled=true;
 try{
  const docs=await loadResearchDocuments();
  const doc=(docs||[]).find(item=>item.id===button.dataset.openDocument);
  if(!doc)throw new Error("This document is no longer in the selected research brief. Refresh the brief and try again.");
  if(activeDocumentObjectUrl){URL.revokeObjectURL(activeDocumentObjectUrl);activeDocumentObjectUrl=null;}
  activeResearchDocument=doc;documentViewerTitle.textContent=doc.original_filename||"Document preview";
  documentViewerStatus.textContent="Loading the original private file. Extraction status: "+String(doc.ingestion_status||"unknown")+".";
  documentViewerBody.replaceChildren();documentViewer.showModal();
  const type=String(doc.content_type||"").toLowerCase().split(";")[0].trim();
  const previewable=["application/pdf","text/plain","text/html","text/csv","image/png","image/jpeg","image/gif","image/webp"].includes(type);
  if(!previewable){
   documentViewerStatus.textContent="The original is safely stored and remains available regardless of extraction status. GiGo does not yet have an in-app renderer for "+(type||"this file type")+". Use Download original to open it in a compatible app.";
   return;
  }
  const blob=await api.blob("/api/v1/research/documents?id="+encodeURIComponent(doc.id)+"&view=inline");
  if(!activeResearchDocument||activeResearchDocument.id!==doc.id)return;
  activeDocumentObjectUrl=URL.createObjectURL(blob);
  if(type==="application/pdf"){
   const frame=document.createElement("iframe");frame.title=doc.original_filename||"PDF document";frame.src=activeDocumentObjectUrl;documentViewerBody.append(frame);
  }else if(type.startsWith("image/")){
   const image=document.createElement("img");image.alt=doc.original_filename||"Uploaded image";image.src=activeDocumentObjectUrl;documentViewerBody.append(image);
  }else{
   const pre=document.createElement("pre");pre.className="document-viewer-text";pre.textContent=await blob.text();documentViewerBody.append(pre);
  }
  documentViewerStatus.textContent="Original file opened. Extraction status: "+String(doc.ingestion_status||"unknown")+". The preview is the uploaded file, not extracted or modified text.";
 }catch(error){
  if(!documentViewer.open)documentViewer.showModal();
  documentViewerStatus.textContent=(error?.message||"Preview could not be loaded.")+" The original remains available through Download original.";
 }finally{button.disabled=false;}
});

document.querySelector("#research-document-list").addEventListener("click",async event=>{
 const button=event.target.closest("[data-extract-document]");if(!button||!selected)return;
 const documentId=button.dataset.extractDocument;button.disabled=true;status.textContent="Verifying and extracting private document…";
 try{
  const result=await api.request("/api/v1/research/documents/extract",{method:"POST",body:JSON.stringify({document_id:documentId})});
  const data=result||{};
  const savedCount=Number(data.passages_saved);
  if(!Number.isInteger(savedCount)||savedCount<=0)throw new Error("The extraction response did not confirm any saved evidence passages. The original document remains available.");
  const passages=await loadRelated();
  if(!Array.isArray(passages)||passages.length<savedCount)throw new Error("GiGo reported "+savedCount+" saved passage(s), but only "+(Array.isArray(passages)?passages.length:0)+" could be reloaded. No success is being reported; refresh the brief and inspect the saved evidence.");
  const passageDisclosure=document.querySelector("#passage-list")?.closest("details");
  if(passageDisclosure)passageDisclosure.open=true;
  document.querySelector("#passage-list")?.scrollIntoView({behavior:"smooth",block:"start"});
  status.textContent="Verified: "+savedCount+" saved evidence passage(s) are now visible below. They remain unreviewed; claim verification was not performed.";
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

async function fetchSelectedResearchReport(){
 if(!selected)throw new Error("Select a research brief first.");
 const response=await api.request("/api/v1/research/report?research_run_id="+encodeURIComponent(selected.id));
 if(!response?.data?.run)throw new Error("Research report was empty.");
 return response.data;
}
function downloadResearchFile(filename,content,mime){
 const blob=new Blob([content],{type:mime}),url=URL.createObjectURL(blob),link=document.createElement("a");
 link.href=url;link.download=filename;link.click();URL.revokeObjectURL(url);
}
function researchCsvCell(value){
 let text=String(value??"");
 if(/^[=+@-]/.test(text))text="'"+text;
 return '"'+text.replaceAll('"','""')+'"';
}
function researchCsv(report){
 const rows=[["record_type","id","title_or_claim","url","status","confidence","source_title","evidence_or_notes"]];
 (report.sources||[]).forEach(source=>rows.push(["source",source.id,source.title,source.url,source.evidence_status,"",source.publisher,source.excerpt]));
 (report.claims||[]).forEach(claim=>{
  const links=(report.claim_evidence||[]).filter(link=>link.claim_id===claim.id);
  const sourceNames=links.map(link=>{
   const passage=(report.passages||[]).find(item=>item.id===link.passage_id);
   return (report.sources||[]).find(item=>item.id===passage?.research_source_id)?.title||"Unknown source";
  }).join("; ");
  rows.push(["claim",claim.id,claim.claim_text,"",claim.verification_status,claim.confidence??"",sourceNames,claim.reviewer_note||""]);
 });
 (report.opportunities||[]).forEach(item=>rows.push(["opportunity",item.id,item.title,"",item.status,"","",item.customer_problem+" | Target: "+(item.target_customer||"Not specified")+" | Validation: "+(item.validation_steps||[]).join("; ")]));
 return rows.map(row=>row.map(researchCsvCell).join(",")).join("\r\n");
}
function researchReportHtml(report){
 const claims=Array.isArray(report.claims)?report.claims:[];
 const sources=Array.isArray(report.sources)?report.sources:[];
 const passages=Array.isArray(report.passages)?report.passages:[];
 const opportunities=Array.isArray(report.opportunities)?report.opportunities:[];
 const countBy=(items,key)=>items.reduce((acc,item)=>{const value=String(item[key]||"unreviewed");acc[value]=(acc[value]||0)+1;return acc;},{});
 const claimCounts=countBy(claims,"verification_status"),sourceCounts=countBy(sources,"evidence_status");
 const chart=(title,counts)=>{
  const entries=Object.entries(counts),max=Math.max(1,...entries.map(([,n])=>n));
  return '<section class="chart"><h3>'+esc(title)+'</h3>'+(entries.length?entries.map(([name,n])=>'<div class="bar-row"><span>'+esc(name.replaceAll("_"," "))+'</span><div class="bar-track"><i style="width:'+Math.round(n/max*100)+'%"></i></div><b>'+n+'</b></div>').join(""):'<p>No records to chart.</p>')+'</section>';
 };
 const sourceRows=sources.map((source,index)=>'<tr><td>'+(index+1)+'</td><td>'+esc(source.title)+'</td><td><a href="'+esc(safeHttps(source.url)||"#")+'">'+esc(source.url)+'</a></td><td>'+esc(source.publisher||"Not recorded")+'</td><td>'+esc(source.evidence_status)+'</td></tr>').join("");
 const claimRows=claims.map((claim,index)=>'<tr><td>'+(index+1)+'</td><td>'+esc(claim.claim_text)+'</td><td>'+esc(claim.claim_type)+'</td><td>'+esc(claim.verification_status)+'</td><td>'+esc(claim.confidence??"Not assessed")+'</td><td>'+esc(claim.reviewer_note||"")+'</td></tr>').join("");
 const passageRows=passages.map((passage,index)=>{
  const source=sources.find(item=>item.id===passage.research_source_id);
  return '<article class="passage"><h4>'+(index+1)+'. '+esc(source?.title||"Unknown source")+'</h4><p>'+esc(passage.passage_text)+'</p><small>'+esc(passage.locator_type)+' '+esc(passage.locator_value||"")+' · '+esc(passage.extraction_method)+' · '+esc(passage.review_status)+'</small></article>';
 }).join("");
 const opportunityRows=opportunities.map((item,index)=>'<article class="opportunity"><h3>'+(index+1)+'. '+esc(item.title)+'</h3><p>'+esc(item.customer_problem)+'</p><p><b>Target:</b> '+esc(item.target_customer||"Not specified")+'<br><b>Solution:</b> '+esc(item.proposed_solution||"Not specified")+'<br><b>Revenue model:</b> '+esc(item.revenue_model||"Not specified")+'<br><b>Validation:</b> '+esc((item.validation_steps||[]).join("; "))+'</p></article>').join("");
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(report.run.title)+'</title><style>@page{size:A4;margin:18mm}*{box-sizing:border-box}body{font:14px/1.6 Arial,sans-serif;color:#18252d;margin:0}h1,h2,h3{line-height:1.25;color:#102a38}h1{font-size:30px}h2{font-size:21px;border-bottom:1px solid #d6e0e5;padding-bottom:8px;margin-top:28px}h3{font-size:16px}p,li{overflow-wrap:anywhere}.cover{padding:22mm 0 14mm;min-height:230mm;display:flex;flex-direction:column;justify-content:center}.meta{color:#58707d}.section{break-inside:avoid;margin:20px 0}.chart{border:1px solid #d9e2e7;padding:14px;border-radius:8px;margin:14px 0;break-inside:avoid}.bar-row{display:grid;grid-template-columns:150px 1fr 28px;gap:8px;align-items:center;margin:7px 0}.bar-track{height:12px;background:#edf2f4;border-radius:10px;overflow:hidden}.bar-track i{display:block;height:100%;background:#286b83}.bar-row b{text-align:right}table{width:100%;border-collapse:collapse;font-size:11px;margin:14px 0}th,td{border:1px solid #d9e2e7;padding:7px;text-align:left;vertical-align:top}th{background:#edf3f5}.passage,.opportunity{border-left:3px solid #7c9eac;padding:8px 14px;margin:14px 0;break-inside:avoid}a{color:#155b78;word-break:break-all}.notice{background:#f2f6f7;padding:12px;border-radius:6px}@media print{a{color:inherit;text-decoration:none}.cover{break-after:page}h2{break-after:avoid}table{break-inside:auto}tr,.passage,.opportunity{break-inside:avoid}button{display:none}}</style></head><body><section class="cover"><p class="meta">GIGO · EVIDENCE-FIRST RESEARCH REPORT</p><h1>'+esc(report.run.title)+'</h1><p>'+esc(report.run.research_question||"Research question not recorded")+'</p><p class="meta">Generated: '+esc(report.generated_at)+'<br>Scope: '+esc(report.run.market_scope||"Not specified")+'<br>Sources: '+sources.length+' · Claims: '+claims.length+' · Evidence passages: '+passages.length+' · Opportunities: '+opportunities.length+'</p><p class="notice">This report distinguishes saved source metadata, extracted passages, owner review labels and AI-generated analysis. An unreviewed source is not independently verified.</p></section><section class="section"><h2>Executive summary</h2><p>'+esc(report.run.summary||"No summary has been recorded.")+'</p><h2>Research question and scope</h2><p><b>Question:</b> '+esc(report.run.research_question||"Not recorded")+'</p><p><b>Scope:</b> '+esc(report.run.market_scope||"Not specified")+'</p><p><b>Findings:</b> '+esc(report.run.findings||"No findings recorded.")+'</p><p><b>Methodology:</b> '+esc(JSON.stringify(report.run.methodology||{}))+'</p></section><section class="section"><h2>Evidence overview</h2>'+chart("Claim verification status",claimCounts)+chart("Source review status",sourceCounts)+'</section><section class="section"><h2>Claims and review status</h2><table><thead><tr><th>#</th><th>Claim</th><th>Type</th><th>Verification</th><th>Confidence</th><th>Reviewer note</th></tr></thead><tbody>'+claimRows+'</tbody></table></section><section class="section"><h2>Source register</h2><table><thead><tr><th>#</th><th>Source</th><th>URL</th><th>Publisher</th><th>Review status</th></tr></thead><tbody>'+sourceRows+'</tbody></table></section><section class="section"><h2>Exact evidence passages</h2>'+passageRows+'</section><section class="section"><h2>Opportunities and validation plans</h2>'+opportunityRows+'</section><section class="section"><h2>Limitations and verification notice</h2><p>'+esc(report.verification_notice||"Review every source and claim before relying on this report.")+'</p><p>Charts in this report count saved records only; they do not imply statistical representativeness. Claims marked supported, contradicted or mixed reflect recorded review status and are not an automated guarantee of truth.</p></section></body></html>';
}
for(const [selector,kind] of [["#export-research-json","json"],["#export-research-csv","csv"],["#print-research-report","print"]]){
 const button=document.querySelector(selector);
 if(!button)continue;
 button.addEventListener("click",async()=>{
  if(!selected)return;
  const printWindow=kind==="print"?window.open("about:blank","_blank"):null;
  button.disabled=true;status.textContent="Preparing "+(kind==="print"?"print-ready report":kind.toUpperCase())+" export…";
  try{
   const report=await fetchSelectedResearchReport();
   if(kind==="json")downloadResearchFile("gigo-research-"+selected.id+".json",JSON.stringify({schema_version:"1.0",exported_at:new Date().toISOString(),report},null,2),"application/json;charset=utf-8");
   else if(kind==="csv")downloadResearchFile("gigo-research-"+selected.id+".csv",researchCsv(report),"text/csv;charset=utf-8");
   else if(printWindow){printWindow.document.open();printWindow.document.write(researchReportHtml(report));printWindow.document.close();printWindow.focus();printWindow.print();}
   else downloadResearchFile("gigo-research-"+selected.id+".html",researchReportHtml(report),"text/html;charset=utf-8");
   status.textContent=kind==="print"?(printWindow?"Print-ready report opened. Choose Save as PDF in your browser's print options.":"The print window was blocked, so GiGo downloaded an HTML report you can open and print.") : kind.toUpperCase()+" research export created.";
  }catch(error){if(printWindow)printWindow.close();showError(error);}
  finally{button.disabled=false;}
 });
}
