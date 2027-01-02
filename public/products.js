const api=window.GIGO_API;const status=document.querySelector("#product-status"),list=document.querySelector("#product-list"),form=document.querySelector("#product-form");const esc=api.esc;
async function loadProducts(){try{const rows=await api.request("/api/v1/products");list.innerHTML=(rows||[]).map(p=>'<article class="module-workbench product-card"><div class="workbench-state"><span class="state-dot"></span><small>'+esc(p.status)+'</small></div><h3>'+esc(p.name)+'</h3><p>'+esc(p.summary||p.customer_problem||"Product brief saved.")+'</p><div class="product-meta"><span>'+esc(p.product_type)+'</span><strong>'+(p.price_amount===null||p.price_amount===undefined?"Price not set":esc(p.price_currency)+" "+Number(p.price_amount).toLocaleString())+'</strong></div><small>Updated '+esc(new Date(p.updated_at).toLocaleDateString())+'</small></article>').join("")||'<p class="welcome-copy">No product briefs yet. Create your first product above.</p>';status.textContent=(rows||[]).length+" product brief(s) saved.";}catch(e){status.textContent=e.message||"Could not load products.";}}
form.addEventListener("submit",async e=>{e.preventDefault();const raw=Object.fromEntries(new FormData(form).entries());const data={...raw,price_amount:raw.price_amount===""?null:Number(raw.price_amount),outline:raw.outline.split("\n").map(x=>x.trim()).filter(Boolean)};status.textContent="Saving product draft…";try{await api.request("/api/v1/products",{method:"POST",body:JSON.stringify(data)});form.reset();status.textContent="Product draft saved.";await loadProducts();}catch(error){status.textContent=error.message||"Could not save product.";}});loadProducts();

const creatorStatus=document.querySelector("#creator-library-status");
const creatorList=document.querySelector("#creator-video-list");
const creatorForm=document.querySelector("#creator-video-form");
function creatorVideoCard(video){
 const duration=video.duration_seconds?Math.floor(video.duration_seconds/60)+"m "+(video.duration_seconds%60)+"s":"Duration not recorded";
 return '<article class="module-workbench"><div class="workbench-state"><span class="state-dot"></span><strong>'+esc(video.rights_status.replace(/_/g," "))+'</strong></div><h3>'+esc(video.title)+'</h3><p>'+esc(video.platform)+' · '+esc(duration)+'</p><p><a href="'+esc(video.source_url)+'" target="_blank" rel="noopener noreferrer">Open source video</a></p><p>Transcript: '+esc((video.transcript_status||"not_provided").replace(/_/g," "))+'</p>'+(video.rights_evidence_url?'<p><a href="'+esc(video.rights_evidence_url)+'" target="_blank" rel="noopener noreferrer">Open rights evidence</a></p>':'')+(video.rights_notes?'<p>'+esc(video.rights_notes)+'</p>':'')+'<small>Added '+esc(new Date(video.created_at).toLocaleDateString())+'</small></article>';
}
let creatorVideos=[],creatorCourses=[],creatorEnrollments=[],activeCourseId=null;
let creatorPartners=[];
let creatorPartnerAuthorizations=[];
async function loadCreatorPartnerPermissions(){
 const [partners,authorizations]=await Promise.all([api.request("/api/v1/partners"),api.request("/api/v1/creator/partner-authorizations")]);
 creatorPartners=partners||[];creatorPartnerAuthorizations=authorizations||[];
 const partnerOptions='<option value="">Select partner</option>'+creatorPartners.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+' · '+esc(p.platform)+'</option>').join("");
 document.querySelector("#creator-course-partner").innerHTML='<option value="">Private / non-partner course</option>'+partnerOptions;
 const active=creatorPartnerAuthorizations.filter(a=>a.status==="granted");
 const resolveAuthorization=partnerId=>active.find(a=>a.partner_candidate_id===partnerId)?.id||"";
 const videoPartner=document.querySelector("#creator-video-partner"),coursePartner=document.querySelector("#creator-course-partner");
 videoPartner.innerHTML='<option value="">Not partner-sourced</option>'+partnerOptions;
 const syncVideo=()=>{document.querySelector("#creator-video-authorization").value=resolveAuthorization(videoPartner.value);};
 const syncCourse=()=>{document.querySelector("#creator-course-authorization").value=resolveAuthorization(coursePartner.value);};
 videoPartner.addEventListener("change",syncVideo);coursePartner.addEventListener("change",syncCourse);syncVideo();syncCourse();
}
async function loadCreatorVideos(){
 try{
  const rows=await api.request("/api/v1/creator/videos");
  creatorVideos=rows||[];
  await loadCreatorPartnerPermissions();
  creatorList.innerHTML=creatorVideos.map(creatorVideoCard).join("")||'<p class="welcome-copy">Your private video library is empty. Add your first video above.</p>';
  creatorStatus.textContent=creatorVideos.length+" creator video(s) in your private library.";
  const options=creatorVideos.map(v=>'<option value="'+esc(v.id)+'">'+esc(v.title)+' · '+esc(v.rights_status)+'</option>').join("");
  document.querySelector("#creator-caption-video").innerHTML=options;
  document.querySelector("#creator-course-videos").innerHTML=options;
 }catch(error){
  creatorList.innerHTML="";
  creatorStatus.textContent=error.message||"Creator library is not available. Confirm migration 0069 has been applied before using this section.";
 }
}
creatorForm.addEventListener("submit",async event=>{
 event.preventDefault();
 const raw=Object.fromEntries(new FormData(creatorForm).entries());
 const payload={...raw,duration_seconds:raw.duration_seconds===""?null:Number(raw.duration_seconds),rights_evidence_url:raw.rights_evidence_url.trim()||null,rights_notes:raw.rights_notes.trim()||null,partner_candidate_id:raw.partner_candidate_id||null,partner_authorization_id:raw.partner_authorization_id||null};
 if(payload.partner_candidate_id&&payload.partner_authorization_id){payload.rights_status="permission_granted";const grant=creatorPartnerAuthorizations.find(a=>a.id===payload.partner_authorization_id);if(!payload.rights_evidence_url&&grant?.evidence_url)payload.rights_evidence_url=grant.evidence_url;}
 if(Boolean(payload.partner_candidate_id)!==Boolean(payload.partner_authorization_id)){creatorStatus.textContent="Partner videos must have both a partner and a verified authorization.";return;}
 if(!/^https:\/\//i.test(payload.source_url)){creatorStatus.textContent="Use a valid HTTPS source URL.";return;}
 if(["licensed","permission_granted"].includes(payload.rights_status)&&!payload.rights_evidence_url){creatorStatus.textContent="Add the HTTPS licence or permission evidence link before recording third-party commercial rights.";return;}
 const button=creatorForm.querySelector("button[type=submit]");button.disabled=true;creatorStatus.textContent="Saving video metadata…";
 try{await api.request("/api/v1/creator/videos",{method:"POST",body:JSON.stringify(payload)});creatorForm.reset();creatorStatus.textContent="Video added to your private library. No video was downloaded.";await loadCreatorVideos();}
 catch(error){creatorStatus.textContent="Could not save video. "+(error.message||"Confirm migration 0069 has been applied.");}
 finally{button.disabled=false;}
});
loadCreatorVideos();


const captionForm=document.querySelector("#creator-caption-form");
captionForm.addEventListener("submit",async event=>{
 event.preventDefault();
 const raw=Object.fromEntries(new FormData(captionForm).entries());
 const videoId=String(raw.video_id||"");
 const button=captionForm.querySelector("button[type=submit]");
 creatorStatus.textContent="Parsing and saving caption timecodes…";button.disabled=true;
 try{
  const result=await api.request("/api/v1/creator/videos/"+encodeURIComponent(videoId)+"/captions",{method:"POST",body:JSON.stringify({caption_text:raw.caption_text})});
  creatorStatus.textContent="Saved "+String(result?.cue_count??"") +" timestamped caption cues. You can now generate a course.";
  captionForm.reset();
 }catch(error){creatorStatus.textContent=error.message||"Could not import captions.";}
 finally{button.disabled=false;}
});

const courseForm=document.querySelector("#creator-course-form");
const courseStatus=document.querySelector("#creator-course-status");
const courseList=document.querySelector("#creator-course-list");
const courseEditor=document.querySelector("#creator-course-editor");
const courseContent=document.querySelector("#creator-course-content");
const editorStatus=document.querySelector("#creator-course-editor-status");
async function loadCreatorCourses(){
 try{
  creatorCourses=await api.request("/api/v1/creator/courses")||[];
  courseList.innerHTML=creatorCourses.map(course=>'<article class="module-workbench"><div class="workbench-state"><span class="state-dot"></span><strong>'+esc(course.status)+'</strong></div><h3>'+esc(course.title)+'</h3><p>'+esc(course.promised_outcome||"Outcome not set")+'</p><p>'+esc(course.target_audience||"Audience not set")+'</p><small>'+(course.quality_report?.eligibleForCommercialRelease?"Commercial review gate passed":"Editorial review required")+'</small><div class="form-row"><button class="secondary-button" type="button" data-course-edit="'+esc(course.id)+'">Edit lessons</button><button class="secondary-button" type="button" data-course-export="'+esc(course.id)+'">Export Markdown</button><button class="secondary-button" type="button" data-course-docx="'+esc(course.id)+'">Word DOCX</button></div></article>').join("")||'<p class="welcome-copy">No guided courses yet. Import captions and generate your first course.</p>';
  const options=creatorCourses.map(course=>'<option value="'+esc(course.id)+'">'+esc(course.title)+'</option>').join("");
  document.querySelector("#creator-distribution-course").innerHTML=creatorCourses.filter(course=>course.partner_candidate_id&&["ready","commercial_review"].includes(course.status)).map(course=>'<option value="'+esc(course.id)+'">'+esc(course.title)+'</option>').join("")||'<option value="">No ready partner courses</option>';
  await loadCourseDistributions();
  document.querySelector("#creator-enrollment-course").innerHTML=options;
  if(creatorCourses.length) await loadEnrollments(creatorCourses[0].id);
 }catch(error){courseStatus.textContent=error.message||"Could not load creator courses.";}
}
courseForm.addEventListener("submit",async event=>{
 event.preventDefault();
 const raw=Object.fromEntries(new FormData(courseForm).entries());
 const selected=Array.from(document.querySelector("#creator-course-videos").selectedOptions).map(option=>option.value);
 if(!selected.length){courseStatus.textContent="Select at least one creator video.";return;}
 const button=courseForm.querySelector("button[type=submit]");button.disabled=true;courseStatus.textContent="GiGo is drafting modules and lessons from your timestamped source material…";
 try{
  const result=await api.request("/api/v1/creator/courses/generate",{method:"POST",body:JSON.stringify({course_goal:raw.course_goal,target_audience:raw.target_audience,video_ids:selected,partner_candidate_id:raw.partner_candidate_id||null,partner_authorization_id:raw.partner_authorization_id||null})});
  courseStatus.textContent="Course draft saved. Editorial review is required before commercial use.";
  courseForm.reset();await loadCreatorCourses();
  if(result?.id){activeCourseId=result.id;courseContent.value=JSON.stringify(result.course_content||{},null,2);courseEditor.hidden=false;}
 }catch(error){courseStatus.textContent=error.message||"Could not generate the course. Confirm captions and rights status.";}
 finally{button.disabled=false;}
});
courseList.addEventListener("click",async event=>{
 const button=event.target.closest("button");if(!button)return;
 const editId=button.dataset.courseEdit,exportId=button.dataset.courseExport;
 if(editId){
  try{const course=await api.request("/api/v1/creator/courses/"+encodeURIComponent(editId));activeCourseId=editId;courseContent.value=JSON.stringify(course.course_content||{},null,2);courseEditor.hidden=false;editorStatus.textContent="Editing "+course.title;courseEditor.scrollIntoView({behavior:"smooth",block:"start"});}
  catch(error){courseStatus.textContent=error.message||"Could not open course editor.";}
 }
 if(exportId) await downloadCourseMarkdown(exportId);
});
async function downloadCourseMarkdown(courseId){
 try{
  const result=await api.request("/api/v1/creator/courses/"+encodeURIComponent(courseId)+"/export");
  const blob=new Blob([result.markdown||""],{type:"text/markdown;charset=utf-8"});
  const href=URL.createObjectURL(blob);const link=document.createElement("a");link.href=href;link.download=result.filename||"GiGo-guided-course.md";document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(href);
 }catch(error){courseStatus.textContent=error.message||"Could not export course.";}
}
async function downloadCourseDocx(courseId){
 try{await api.download("/api/v1/creator/courses/"+encodeURIComponent(courseId)+"/export/docx");courseStatus.textContent="Editable Word document downloaded.";}
 catch(error){courseStatus.textContent=error.message||"Could not export the Word document.";}
}
document.querySelector("#save-creator-course").addEventListener("click",async()=>{
 if(!activeCourseId)return;
 try{const edited=JSON.parse(courseContent.value);editorStatus.textContent="Saving lesson edits…";
  const result=await api.request("/api/v1/creator/courses/"+encodeURIComponent(activeCourseId),{method:"PATCH",body:JSON.stringify({course_content:edited})});
  editorStatus.textContent="Saved. Status: "+result.status+". "+(result.quality_report?.errors?.length?"Editorial issues remain.":"Ready for editorial review.");
  await loadCreatorCourses();
 }catch(error){editorStatus.textContent=error.message||"Course JSON is invalid or could not be saved.";}
});
document.querySelector("#export-creator-course").addEventListener("click",()=>{if(activeCourseId)downloadCourseMarkdown(activeCourseId);});
document.querySelector("#export-creator-course-docx").addEventListener("click",()=>{if(activeCourseId)downloadCourseDocx(activeCourseId);});
document.querySelector("#print-creator-course").addEventListener("click",async()=>{
 if(!activeCourseId)return;
 try{
  const result=await api.request("/api/v1/creator/courses/"+encodeURIComponent(activeCourseId)+"/export");
  const printArea=document.querySelector("#creator-course-print");printArea.textContent=result.markdown||"";printArea.hidden=false;window.print();printArea.hidden=true;
 }catch(error){editorStatus.textContent=error.message||"Could not prepare the print view.";}
});

const enrollmentForm=document.querySelector("#creator-enrollment-form");
const enrollmentList=document.querySelector("#creator-enrollment-list");
const enrollmentStatus=document.querySelector("#creator-enrollment-status");
const progressForm=document.querySelector("#creator-progress-form");
const progressList=document.querySelector("#creator-progress-list");
const progressStatus=document.querySelector("#creator-progress-status");
async function loadEnrollments(courseId){
 if(!courseId){enrollmentList.innerHTML="";return;}
 try{
  creatorEnrollments=await api.request("/api/v1/creator/courses/"+encodeURIComponent(courseId)+"/enrollments")||[];
  const options=creatorEnrollments.map(e=>'<option value="'+esc(e.id)+'">'+esc(e.learner_name)+'</option>').join("");
  document.querySelector("#creator-progress-enrollment").innerHTML=options;
  enrollmentList.innerHTML=creatorEnrollments.map(e=>'<article class="module-workbench"><strong>'+esc(e.learner_name)+'</strong><p>'+esc(e.learner_email||"Email not supplied")+'</p><small>'+esc(e.status)+' · Enrolled '+esc(new Date(e.enrolled_at).toLocaleDateString())+'</small></article>').join("")||'<p class="welcome-copy">No learners enrolled yet.</p>';
  await loadProgress(courseId);
 }catch(error){enrollmentStatus.textContent=error.message||"Could not load learner enrollments.";}
}
enrollmentForm.addEventListener("submit",async event=>{
 event.preventDefault();const raw=Object.fromEntries(new FormData(enrollmentForm).entries());
 try{
  await api.request("/api/v1/creator/courses/"+encodeURIComponent(raw.course_id)+"/enrollments",{method:"POST",body:JSON.stringify({learner_name:raw.learner_name,learner_email:raw.learner_email||null})});
  enrollmentStatus.textContent="Learner added to the private course tracker.";enrollmentForm.reset();await loadEnrollments(raw.course_id);
 }catch(error){enrollmentStatus.textContent=error.message||"Could not add learner.";}
});
document.querySelector("#creator-enrollment-course").addEventListener("change",event=>loadEnrollments(event.target.value));
async function loadProgress(courseId){
 try{
  const rows=await api.request("/api/v1/creator/courses/"+encodeURIComponent(courseId)+"/progress")||[];
  progressList.innerHTML=rows.map(p=>'<article class="module-workbench"><strong>'+esc(p.lesson_key)+'</strong><p>'+esc(p.status)+' · '+esc(p.percent_complete)+'%</p><small>'+esc(p.checkpoint_response||"No checkpoint response")+'</small></article>').join("")||'<p class="welcome-copy">No lesson progress recorded yet.</p>';
 }catch(error){progressStatus.textContent=error.message||"Could not load learner progress.";}
}
progressForm.addEventListener("submit",async event=>{
 event.preventDefault();const raw=Object.fromEntries(new FormData(progressForm).entries());
 const enrollment=creatorEnrollments.find(item=>item.id===raw.enrollment_id);
 if(!enrollment){progressStatus.textContent="Select a valid learner enrollment.";return;}
 try{
  await api.request("/api/v1/creator/courses/"+encodeURIComponent(enrollment.course_id)+"/progress",{method:"POST",body:JSON.stringify({enrollment_id:raw.enrollment_id,lesson_key:raw.lesson_key,status:raw.status,percent_complete:Number(raw.percent_complete),checkpoint_response:raw.checkpoint_response})});
  progressStatus.textContent="Learner progress saved.";await loadProgress(enrollment.course_id);
 }catch(error){progressStatus.textContent=error.message||"Could not save learner progress.";}
});
loadCreatorCourses();

const distributionForm=document.querySelector("#creator-distribution-form");
const distributionStatus=document.querySelector("#creator-distribution-status");
const distributionList=document.querySelector("#creator-distribution-list");
let courseDistributions=[];
async function loadCourseDistributions(){
 try{
  courseDistributions=await api.request("/api/v1/creator/course-distributions")||[];
  distributionList.innerHTML=courseDistributions.map(row=>{
   const pending=row.provider_result?.pending_stage||null;
   const stage=pending?.stage||"No stage awaiting approval";
   const approval=pending?.approval_id||"";
   const isPublished=row.status==="published";
   return '<article class="data-card"><div><strong>'+esc(row.status)+'</strong><p>Price: '+esc(String(row.price_amount))+' '+esc(row.price_currency)+'</p><small>Course '+esc(row.course_id)+' · Whop course '+esc(row.whop_course_id||"not uploaded")+' · Product '+esc(row.whop_product_id||"not created")+'</small><p>'+esc(row.checkout_url||"Checkout link not created yet.")+'</p><p>Next stage: '+esc(stage)+'</p>'+(approval?'<small>Approval: '+esc(approval)+'</small>':'')+'<div class="button-row">'+(isPublished?'':'<button class="secondary-button" type="button" data-distribution-prepare="'+esc(row.id)+'">Prepare next approval</button>')+(approval?'<button class="primary-button" type="button" data-distribution-execute="'+esc(row.id)+'">Execute approved stage</button><button class="secondary-button" type="button" data-distribution-recover="'+esc(row.id)+'">Recover rejected/expired approval</button>':'')+'<a class="secondary-button" href="/operations">Review in Operations</a></div></div></article>';
  }).join("")||'<div class="empty-card">No Whop distribution drafts yet.</div>';
 }catch(error){distributionStatus.textContent=error.message||"Could not load distribution drafts.";}
}
distributionList.addEventListener("click",async event=>{
 const prepare=event.target.closest("[data-distribution-prepare]");
 if(prepare){
  prepare.disabled=true;distributionStatus.textContent="Preparing the next Whop action for owner approval…";
  try{
   const result=await api.request("/api/v1/creator/course-distributions/"+encodeURIComponent(prepare.dataset.distributionPrepare)+"/prepare-approval",{method:"POST",body:JSON.stringify({})});
   distributionStatus.textContent="Approval prepared for "+String(result.pending_stage?.stage||result.stage?.stage||"the next stage")+". Review and approve it in Operations before execution.";
   await loadCourseDistributions();
  }catch(error){distributionStatus.textContent=error.message||"Could not prepare the next Whop approval.";}
  finally{prepare.disabled=false;}
  return;
 }
 const recover=event.target.closest("[data-distribution-recover]");
 if(recover){
  recover.disabled=true;distributionStatus.textContent="Checking whether the saved approval was rejected or expired…";
  try{
   const result=await api.request("/api/v1/creator/course-distributions/"+encodeURIComponent(recover.dataset.distributionRecover)+"/recover-approval",{method:"POST",body:JSON.stringify({})});
   distributionStatus.textContent="Recovered the "+String(result.previous_status||"closed")+" approval. You can now prepare a fresh approval for the same stage.";
   await loadCourseDistributions();
  }catch(error){distributionStatus.textContent=error.message||"The approval cannot be recovered yet.";}
  finally{recover.disabled=false;}
  return;
 }
 const execute=event.target.closest("[data-distribution-execute]");
 if(execute){
  const row=courseDistributions.find(item=>item.id===execute.dataset.distributionExecute);
  const approvalId=row?.provider_result?.pending_stage?.approval_id;
  if(!approvalId){distributionStatus.textContent="No saved pending approval was found.";return;}
  execute.disabled=true;distributionStatus.textContent="Checking approval and executing one Whop stage…";
  try{
   const result=await api.request("/api/v1/creator/course-distributions/"+encodeURIComponent(row.id)+"/execute-approved",{method:"POST",body:JSON.stringify({approval_id:approvalId})});
   distributionStatus.textContent="Completed "+String(result.stage||"the approved stage")+". Prepare the next stage when ready.";
   await loadCourseDistributions();
  }catch(error){distributionStatus.textContent=error.message||"The Whop stage could not be executed. Check Operations for its approval state.";}
  finally{execute.disabled=false;}
 }
});
distributionForm.addEventListener("submit",async event=>{
 event.preventDefault();const data=Object.fromEntries(new FormData(distributionForm).entries()),button=distributionForm.querySelector("button");
 button.disabled=true;distributionStatus.textContent="Saving private distribution draft…";
 try{
  await api.request("/api/v1/creator/course-distributions",{method:"POST",body:JSON.stringify({
   course_id:data.course_id,price_amount:Number(data.price_amount),price_currency:data.price_currency,idempotency_key:"course-dist-"+crypto.randomUUID()
  })});
  distributionStatus.textContent="Distribution draft saved. No Whop listing or checkout has been created.";
  await loadCourseDistributions();
 }catch(error){distributionStatus.textContent=error.message||"Could not prepare the distribution draft.";}
 finally{button.disabled=false;}
});
