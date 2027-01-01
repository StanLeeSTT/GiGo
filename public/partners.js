const api=window.GIGO_API;const status=document.querySelector("#partner-status"),list=document.querySelector("#partner-list"),form=document.querySelector("#partner-form");const esc=api.esc;
const courseAcceptanceForm=document.querySelector("#partner-course-acceptance-form");
async function loadPartnerAcceptanceChoices(){
 const rows=await api.request("/api/v1/partners");
 const select=document.querySelector("#partner-course-acceptance-candidate");
 select.innerHTML='<option value="">Select a saved partner</option>'+(rows||[]).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+' · '+esc(p.platform)+'</option>').join("");
}
courseAcceptanceForm.addEventListener("submit",async event=>{
 event.preventDefault();const form=event.currentTarget,data=new FormData(form),output=document.querySelector("#partner-course-acceptance-status"),button=form.querySelector("button[type=submit]");
 const payload={partner_candidate_id:data.get("partner_candidate_id"),confirmation_method:data.get("confirmation_method"),evidence_url:data.get("evidence_url"),authorized_platforms:String(data.get("authorized_platforms")||"").split(",").map(v=>v.trim()).filter(Boolean),authorized_uses:data.getAll("authorized_uses"),partner_identity_confirmed:data.get("partner_identity_confirmed")==="true",restrictions:data.get("restrictions")};
 if(!["derive_course","commercial_distribution","promote_course_link"].every(use=>payload.authorized_uses.includes(use))){output.textContent="All three course partnership terms must be explicitly accepted.";return;}
 if(!confirm("Confirm that the partner has accepted the course creation, commercial sale and link-promotion terms recorded in the written evidence?"))return;
 button.disabled=true;output.textContent="Recording accepted partnership terms…";
 try{await api.request("/api/v1/creator/partner-authorizations",{method:"POST",body:JSON.stringify(payload)});form.reset();output.textContent="Accepted terms recorded and linked to this partner. Product Studio can now use this partner's active agreement.";await loadPartnerAcceptanceChoices();}
 catch(error){output.textContent=error.message||"Could not record partnership acceptance. Verify the evidence and selected terms.";}
 finally{button.disabled=false;}
});
loadPartnerAcceptanceChoices().catch(error=>{document.querySelector("#partner-course-acceptance-status").textContent=error.message||"Could not load partners.";});
async function loadPartners(){try{const rows=await api.request("/api/v1/partners");list.innerHTML=(rows||[]).map(p=>'<article class="module-workbench partner-card"><div class="workbench-state"><span class="state-dot"></span><small>'+esc(p.recommendation.replace(/_/g," "))+'</small></div><h3>'+esc(p.name)+'</h3><p>'+esc(p.niche||p.platform)+'</p><div class="product-meta"><span>'+esc(p.platform)+' · '+(p.follower_count===null?"followers unknown":Number(p.follower_count).toLocaleString()+" followers")+'</span><strong>'+(p.total_score===null?"Unscored":Number(p.total_score).toFixed(1)+"/100")+'</strong></div><a href="'+esc(p.profile_url)+'" target="_blank" rel="noopener noreferrer">Open profile ↗</a><small>Status: '+esc(p.status)+'</small></article>').join("")||'<p class="welcome-copy">No partner candidates saved yet.</p>';status.textContent=(rows||[]).length+" candidate(s) saved.";}catch(e){status.textContent=e.message||"Could not load candidates.";}}
form.addEventListener("submit",async e=>{e.preventDefault();const raw=Object.fromEntries(new FormData(form).entries());const keys=["audience_fit","authenticity_engagement","credibility_reputation","reach_consistency","commercial_potential","brand_values","operational_readiness","legal_rights_readiness"];const entered=keys.every(k=>raw[k]!=="");const score_components=entered?Object.fromEntries(keys.map(k=>[k,Number(raw[k])])):null;const data={name:raw.name,platform:raw.platform,profile_url:raw.profile_url,niche:raw.niche||null,follower_count:raw.follower_count===""?null:Number(raw.follower_count),average_views:raw.average_views===""?null:Number(raw.average_views),business_email:raw.business_email||null,has_competing_offer:raw.has_competing_offer===""?null:raw.has_competing_offer==="true",score_components,evidence:raw.evidence.split("\n").map(x=>x.trim()).filter(Boolean),due_diligence:{hard_stop:raw.hard_stop==="true"}};status.textContent="Saving candidate and calculating evidence score…";try{const result=await api.request("/api/v1/partners",{method:"POST",body:JSON.stringify(data)});form.reset();const saved=Array.isArray(result)?result[0]:result?.[0];status.textContent=saved?"Candidate saved.":"Candidate saved.";await loadPartners();}catch(error){status.textContent=error.message||"Could not save candidate.";}});loadPartners();
const discovered=document.querySelector("#discovered-creators");
const refreshDiscovered=document.querySelector("#refresh-discovered-creators");
async function loadDiscoveredCreators(){
  if(!discovered)return;
  discovered.textContent="Loading verified YouTube discoveries…";
  try{
    const rows=await api.request("/api/v1/collection/items");
    const eligible=(rows||[]).filter(item=>item.source_platform==="youtube"&&item.source_type==="creator_channel"&&item.access_method==="youtube_data_api_v3"&&item.record&&typeof item.record.channel_title==="string");
    if(!eligible.length){discovered.innerHTML='<p class="welcome-copy">No verified YouTube channel discoveries yet. Run a YouTube creator discovery job first.</p>';return;}
    discovered.innerHTML=eligible.map(item=>{
      const record=item.record||{},videos=Array.isArray(record.recent_videos)?record.recent_videos:[];
      const followers=record.subscriber_count===null||record.subscriber_count===undefined?"Audience size unknown":Number(record.subscriber_count).toLocaleString()+" subscribers";
      const views=record.recent_average_views===null||record.recent_average_views===undefined?"Recent views unknown":Number(record.recent_average_views).toLocaleString()+" average views (sample)";
      return '<article class="module-workbench partner-card"><div class="workbench-state"><span class="state-dot"></span><small>Verified public YouTube API record</small></div><h3>'+esc(record.channel_title)+'</h3><p>'+esc(item.record.query||"Creator discovery")+'</p><div class="product-meta"><span>'+esc(followers)+'</span><strong>'+esc(views)+'</strong></div><small>'+videos.length+' recent upload(s) sampled · '+esc(item.observed_at||"Observation time unavailable")+'</small><p><a href="'+esc(item.source_url)+'" target="_blank" rel="noopener noreferrer">Open channel ↗</a></p><button class="primary-button" type="button" data-import-creator="'+esc(item.id)+'">Import to Partner Studio</button></article>';
    }).join("");
    discovered.querySelectorAll("[data-import-creator]").forEach(button=>button.addEventListener("click",async()=>{
      const id=button.getAttribute("data-import-creator");
      button.disabled=true;button.textContent="Importing…";
      try{const result=await api.request("/api/v1/collection/items/"+encodeURIComponent(id)+"/partner-candidate",{method:"POST",body:JSON.stringify({})});const candidate=result?.candidate;button.textContent=result?.already_exists?"Already in Partner Studio":"Imported for review";button.disabled=true;status.textContent=result?.already_exists?"This creator is already saved in Partner Studio.":"Creator saved to Partner Studio for review.";await loadPartners();}
      catch(error){button.disabled=false;button.textContent="Import to Partner Studio";status.textContent=error.message||"Could not import this creator.";}
    }));
  }catch(error){discovered.textContent=error.message||"Could not load creator discoveries.";}
}
refreshDiscovered?.addEventListener("click",loadDiscoveredCreators);
loadDiscoveredCreators();
