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
async function loadCreatorVideos(){
 try{
  const rows=await api.request("/api/v1/creator/videos");
  creatorList.innerHTML=(rows||[]).map(creatorVideoCard).join("")||'<p class="welcome-copy">Your private video library is empty. Add your first video above.</p>';
  creatorStatus.textContent=(rows||[]).length+" creator video(s) in your private library.";
 }catch(error){
  creatorList.innerHTML="";
  creatorStatus.textContent=error.message||"Creator library is not available. Confirm migration 0069 has been applied before using this section.";
 }
}
creatorForm.addEventListener("submit",async event=>{
 event.preventDefault();
 const raw=Object.fromEntries(new FormData(creatorForm).entries());
 const payload={...raw,duration_seconds:raw.duration_seconds===""?null:Number(raw.duration_seconds),rights_evidence_url:raw.rights_evidence_url.trim()||null,rights_notes:raw.rights_notes.trim()||null};
 if(!/^https:\/\//i.test(payload.source_url)){creatorStatus.textContent="Use a valid HTTPS source URL.";return;}
 if(["licensed","permission_granted"].includes(payload.rights_status)&&!payload.rights_evidence_url){creatorStatus.textContent="Add the HTTPS licence or permission evidence link before recording third-party commercial rights.";return;}
 const button=creatorForm.querySelector("button[type=submit]");button.disabled=true;creatorStatus.textContent="Saving video metadata…";
 try{await api.request("/api/v1/creator/videos",{method:"POST",body:JSON.stringify(payload)});creatorForm.reset();creatorStatus.textContent="Video added to your private library. No video was downloaded.";await loadCreatorVideos();}
 catch(error){creatorStatus.textContent="Could not save video. "+(error.message||"Confirm migration 0069 has been applied.");}
 finally{button.disabled=false;}
});
loadCreatorVideos();
