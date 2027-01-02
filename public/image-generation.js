const api=window.GIGO_API,esc=api.esc,status=document.querySelector("#image-generation-status"),quota=document.querySelector("#image-generation-quota"),form=document.querySelector("#image-generation-form"),list=document.querySelector("#generated-image-list");
function card(item){
 const image=item.image_url?'<img class="generated-image-preview" src="'+esc(item.image_url)+'" alt="'+esc(item.title)+'" loading="lazy">':'<div class="empty-card">Preview unavailable. You can still download the file.</div>';
 const retention=item.delivery_confirmed_at?'<small>Delivered · automatic image deletion after '+esc(new Date(item.delete_after).toLocaleString())+'</small>':'<small>Image is retained until delivery is confirmed. Confirming delivery starts a 14-day deletion timer.</small>';
 const delivered=item.delivery_confirmed_at?'':'<button class="secondary-button" type="button" data-mark-image-delivered="'+esc(item.id)+'">Mark as delivered</button>';
 return '<article class="module-workbench generated-image-card">'+image+'<h3>'+esc(item.title)+'</h3><p>'+esc(item.prompt)+'</p><small>'+esc(new Date(item.created_at).toLocaleString())+'</small>'+retention+'<div class="button-row"><button class="secondary-button" type="button" data-download-image="'+esc(item.id)+'">Download</button>'+delivered+'<button class="secondary-button" type="button" data-delete-image="'+esc(item.id)+'">Delete</button></div></article>';
}
async function loadImages(){
 try{
  const result=await api.request("/api/v1/creative/assets");
  const rows=Array.isArray(result.assets)?result.assets:[];
  list.innerHTML=rows.map(card).join("")||'<div class="empty-card">No generated images yet.</div>';
  const used=Number(result.quota?.reserved_neurons||0),limit=Number(result.quota?.daily_limit||8000);
  quota.textContent="Free-only daily allowance: "+used.toLocaleString()+" / "+limit.toLocaleString()+" reserved Neurons. Each image reserves 400 Neurons; failed attempts are not refunded.";
 }catch(error){list.innerHTML='<div class="empty-card">Could not load generated images.</div>';status.textContent=error.message;}
}
form.addEventListener("submit",async event=>{
 event.preventDefault();
 const title=document.querySelector("#image-generation-title").value.trim();
 const prompt=document.querySelector("#image-generation-prompt").value.trim();
 const studio=document.querySelector("#image-generation-studio").value;
 if(!prompt||prompt.length>2048){status.textContent="Enter a prompt between 1 and 2,048 characters.";return;}
 const button=form.querySelector("button[type=submit]");button.disabled=true;status.textContent="Generating one image with FLUX.1 schnell…";
 try{
  await api.request("/api/v1/creative/generate",{method:"POST",body:JSON.stringify({title:title||"Generated image",prompt,studio})});
  status.textContent="Image generated and saved privately. No paid fallback was used.";
  form.reset();
  await loadImages();
 }catch(error){status.textContent="Image generation did not complete: "+error.message;await loadImages();}
 finally{button.disabled=false;}
});
list.addEventListener("click",async event=>{
 const delivered=event.target.closest("[data-mark-image-delivered]");
 if(delivered){if(!window.confirm("Confirm this image has been delivered? Its private file will be automatically deleted 14 days from confirmation."))return;delivered.disabled=true;try{await api.request("/api/v1/creative/assets/delivered?id="+encodeURIComponent(delivered.dataset.markImageDelivered),{method:"POST"});status.textContent="Delivery confirmed. The private image is scheduled for automatic deletion in 14 days.";await loadImages();}catch(error){status.textContent="Could not confirm delivery: "+error.message;}finally{delivered.disabled=false;}return;}
 const download=event.target.closest("[data-download-image]");
 if(download){download.disabled=true;try{await api.download("/api/v1/creative/assets?id="+encodeURIComponent(download.dataset.downloadImage),"gigo-image.jpg");}catch(error){status.textContent=error.message;}finally{download.disabled=false;}return;}
 const remove=event.target.closest("[data-delete-image]");
 if(remove){remove.disabled=true;try{await api.request("/api/v1/creative/assets?id="+encodeURIComponent(remove.dataset.deleteImage),{method:"DELETE"});status.textContent="Private image deleted.";await loadImages();}catch(error){status.textContent="Could not delete image: "+error.message;}finally{remove.disabled=false;}}
});
loadImages();
