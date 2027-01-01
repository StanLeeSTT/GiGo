const api=window.GIGO_API,form=document.querySelector("#assistant-form"),input=document.querySelector("#assistant-input"),feed=document.querySelector("#assistant-feed"),status=document.querySelector("#assistant-status"),voiceBtn=document.querySelector("#voice-button"),voiceCancelBtn=document.querySelector("#voice-cancel"),stopSpeechBtn=document.querySelector("#stop-speech"),speakToggle=document.querySelector("#speak-toggle"),historyToggle=document.querySelector("#history-toggle"),historyPanel=document.querySelector("#conversation-history"),historyRefresh=document.querySelector("#history-refresh"),conversationList=document.querySelector("#conversation-list");let conversation=null,listening=false,recognition=null;const sendButton=form.querySelector('button[type="submit"]');function bubble(text,kind="assistant"){const el=document.createElement("div");el.className="chat-bubble "+kind;el.textContent=text;feed.appendChild(el);feed.scrollTop=feed.scrollHeight;return el;}function speak(text){
 if(!("speechSynthesis" in window)||!speakToggle.checked||!text.trim())return;
 speechSynthesis.cancel();
 const utterance=new SpeechSynthesisUtterance(text);
 utterance.lang=navigator.language||"en-NG";
 utterance.rate=1;
 utterance.pitch=1;
 const voices=speechSynthesis.getVoices();
 const locale=utterance.lang.toLowerCase();
 const preferred=voices.find(v=>v.lang.toLowerCase()===locale)||voices.find(v=>v.lang.toLowerCase().startsWith(locale.split("-")[0]))||voices.find(v=>/^en(-|_)/i.test(v.lang));
 if(preferred)utterance.voice=preferred;
 if(stopSpeechBtn)stopSpeechBtn.disabled=false;
 utterance.onend=()=>{if(stopSpeechBtn)stopSpeechBtn.disabled=true;};
 utterance.onerror=()=>{if(stopSpeechBtn)stopSpeechBtn.disabled=true;};
 speechSynthesis.speak(utterance);
}
let executionSequence=0;
const pendingTraceRows=new Map();
const workflowRows=new Map();
const activeWorkflowRows=new Map();
function resetExecutionView(){
 executionSequence=0;pendingTraceRows.clear();workflowRows.clear();activeWorkflowRows.clear();
 const trace=document.querySelector("#tool-activity");
 const timeline=document.querySelector("#workflow-timeline");
 if(timeline)timeline.innerHTML=`<div class="workflow-empty"><span class="workflow-empty-orbit"></span><span>GiGo workflow steps will appear here as they run.</span></div>`;
 const summary=document.querySelector("#workflow-summary");if(summary)summary.textContent="Planning next action";
 if(trace)trace.innerHTML='<div class="trace-empty">Live tool activity will appear here.</div>';
 document.querySelector("#tool-count").textContent="0 steps";
 document.querySelector("#execution-progress-fill").style.width="0%";
 document.querySelectorAll("[data-workspace-module]").forEach(node=>node.classList.remove("is-active","is-complete"));
 document.querySelector("#execution-current").textContent="Standing by";
 document.querySelector("#reactor-caption").textContent="GiGo is ready";
 document.querySelector("#module-map-state").textContent="No active module";
 document.querySelector("#module-preview-label").textContent="Awaiting activity";
}
function addExecutionTrace(event,statusLabel){
 const trace=document.querySelector("#tool-activity");
 if(!trace)return null;
 trace.querySelector(".trace-empty")?.remove();
 const row=document.createElement("div");row.className="trace-item";
 const dot=document.createElement("i");dot.className="trace-dot "+(statusLabel==="FAILED"?"failed":statusLabel==="RUNNING"?"running":"done");
 const copy=document.createElement("div");copy.className="trace-copy";
 const label=document.createElement("strong");label.textContent=String(event.name||"workspace_tool").replace(/_/g," ");
 const meta=document.createElement("small");meta.textContent=(event.module||"Workspace")+" · "+statusLabel;
 copy.append(label,meta);row.append(dot,copy);trace.prepend(row);
 while(trace.children.length>8)trace.lastElementChild.remove();
 return row;
}

function addWorkflowStep(event,status){
 const timeline=document.querySelector("#workflow-timeline");if(!timeline)return null;
 timeline.querySelector(".workflow-empty")?.remove();
 const row=document.createElement("article");row.className="workflow-step is-"+status;
 const marker=document.createElement("span");marker.className="workflow-step-marker";marker.textContent=status==="running"?"↻":status==="completed"?"✓":status==="failed"?"!":"—";
 const body=document.createElement("div");body.className="workflow-step-body";
 const title=document.createElement("strong");title.textContent=String(event.name||"Workspace action").replace(/_/g," ");
 const detail=document.createElement("small");detail.textContent=String(event.module||"Workspace")+" · "+status.toUpperCase();
 const stamp=document.createElement("time");stamp.textContent=new Date().toLocaleTimeString();
 body.append(title,detail);row.append(marker,body,stamp);timeline.appendChild(row);
 const summary=document.querySelector("#workflow-summary");if(summary)summary.textContent=timeline.querySelectorAll(".workflow-step").length+" recorded step(s)";
 return row;
}
function setWorkflowStepStatus(row,status,event){
 if(!row)return;
 row.classList.remove("is-running","is-completed","is-failed","is-skipped","is-unknown");row.classList.add("is-"+status);
 const marker=row.querySelector(".workflow-step-marker");if(marker)marker.textContent=status==="completed"?"✓":status==="failed"?"!":status==="skipped"?"—":"?";
 const detail=row.querySelector("small");if(detail)detail.textContent=(String(event?.module||"Workspace")+" · "+status.replace(/_/g," ").toUpperCase()+(status==="failed"&&event?.reason?" — "+String(event.reason).slice(0,140):""));
 const stamp=row.querySelector("time");if(stamp)stamp.textContent=status==="unknown"?"Outcome not confirmed":new Date().toLocaleTimeString();
}
function handleExecutionEvent(event){
 if(!event||typeof event!=="object")return;
 const state=document.querySelector("#console-state");
 const current=document.querySelector("#execution-current");
 const caption=document.querySelector("#reactor-caption");
 const count=document.querySelector("#tool-count");
 const fill=document.querySelector("#execution-progress-fill");
 if(event.type==="tool_started"){
  executionSequence++;
  const workflowRow=addWorkflowStep(event,"running");
  workflowRows.set(executionSequence,workflowRow);
  activeWorkflowRows.set(String(event.name||"workspace_tool"),workflowRow);
  const module=String(event.module||"Workspace");
  const moduleNode=Array.from(document.querySelectorAll("[data-workspace-module]")).find(node=>node.dataset.workspaceModule===module);
  if(moduleNode){
   const frame=document.querySelector("#module-preview-frame");
   const previewLabel=document.querySelector("#module-preview-label");
   const moduleUrl=moduleNode.getAttribute("href");
   if(frame&&moduleUrl&&frame.dataset.currentModule!==module){frame.src=moduleUrl;frame.dataset.currentModule=module;}
   if(previewLabel)previewLabel.textContent=module+" · live view";
  }
  document.querySelectorAll("[data-workspace-module]").forEach(node=>{node.classList.remove("is-active");if(node.dataset.workspaceModule===module){node.classList.add("is-active");node.classList.remove("is-complete");}});
  document.querySelector("#module-map-state").textContent="Working in "+module;
  current.textContent=module+" / "+String(event.name||"tool").replace(/_/g," ");
  caption.textContent="Tool executing · step "+executionSequence;
  state.textContent="EXECUTING";
  count.textContent=executionSequence+" step"+(executionSequence===1?"":"s");
  fill.style.width=Math.min(100,executionSequence*12)+"%";
  const row=addExecutionTrace(event,"RUNNING");
  pendingTraceRows.set(String(event.name||"workspace_tool"),row);
 }else if(event.type==="tool_finished"){
  const module=String(event.module||"Workspace");
  const node=Array.from(document.querySelectorAll("[data-workspace-module]")).find(item=>item.dataset.workspaceModule===module);
  if(node){node.classList.remove("is-active");if(event.status==="completed")node.classList.add("is-complete");}
  const row=pendingTraceRows.get(String(event.name||"workspace_tool"));
  if(row){const meta=row.querySelector("small"),dot=row.querySelector(".trace-dot");if(meta)meta.textContent=module+" · "+(event.status==="completed"?"COMPLETE":"FAILED");if(dot)dot.className="trace-dot "+(event.status==="completed"?"done":"failed");}
  pendingTraceRows.delete(String(event.name||"workspace_tool"));
  const activeRow=activeWorkflowRows.get(String(event.name||"workspace_tool"));
  setWorkflowStepStatus(activeRow,event.status==="completed"?"completed":"failed",event);
  activeWorkflowRows.delete(String(event.name||"workspace_tool"));
  caption.textContent=event.status==="completed"?"Tool completed":"Tool failed";
  document.querySelector("#module-map-state").textContent=module+" · "+(event.status==="completed"?"Complete":"Needs attention");
 }else if(event.type==="tool_skipped"){
  addExecutionTrace(event,"SKIPPED");
  const skipped=addWorkflowStep(event,"skipped");
  setWorkflowStepStatus(skipped,"skipped",event);
 }else if(event.type==="assistant_completed"){
  state.textContent="RESPONSE READY";
  const summary=document.querySelector("#workflow-summary");if(summary)summary.textContent=Number(event.tool_count||executionSequence)+" step(s) reported · complete";
  current.textContent="Execution complete";
  caption.textContent=Number(event.tool_count||0)+" tool operation(s) reported";
  document.querySelector("#module-map-state").textContent="Workspace idle";
  if(event.provider)document.querySelector("#trace-provider").textContent=event.provider+" · "+(event.model||"");
 }
}
async function streamAssistantChat(text){
 let token=sessionStorage.getItem("gigo_access_token");
 if(!token){location.replace("/login");throw new Error("Sign in required.");}
 const requestId=crypto.randomUUID();
 const controller=typeof AbortController!=="undefined"?new AbortController():null;
 const requestSignal=typeof AbortSignal!=="undefined"&&typeof AbortSignal.timeout==="function"?AbortSignal.timeout(180000):controller?.signal;
 const fallbackTimer=controller&&!(typeof AbortSignal!=="undefined"&&typeof AbortSignal.timeout==="function")?setTimeout(()=>controller.abort(),180000):null;
 const sendRequest=()=>fetch("/api/v1/assistant/chat/stream",{
  method:"POST",signal:requestSignal,
  headers:{"content-type":"application/json",authorization:"Bearer "+token},
  body:JSON.stringify({message:text,conversation_id:conversation,request_id:requestId})
 });
 try{
  let response=await sendRequest();
  if(response.status===401&&await api.refresh()){
   token=sessionStorage.getItem("gigo_access_token");response=await sendRequest();
  }
  if(!response.ok){
   const payload=await response.json().catch(()=>({}));
   if(response.status===401){api.clear();location.replace("/login");}
   throw new Error(payload.error?.message||"GiGo could not start the live execution stream.");
  }
  if(!response.body)throw new Error("This browser cannot display GiGo's live execution stream.");
  const reader=response.body.getReader(),decoder=new TextDecoder();
  let buffer="",finalResult=null;
  const processFrame=frame=>{
   const data=frame.split("\n").filter(line=>line.startsWith("data:")).map(line=>line.slice(5).trim()).join("\n");
   if(!data)return;
   let event;try{event=JSON.parse(data);}catch{return;}
   if(event.type==="error")throw new Error(event.message||"GiGo execution failed.");
   if(event.type==="final"){finalResult=event;return;}
   handleExecutionEvent(event);
  };
  while(true){
   const chunk=await reader.read();if(chunk.done)break;
   buffer+=decoder.decode(chunk.value,{stream:true});
   const frames=buffer.split("\n\n");buffer=frames.pop()||"";
   for(const frame of frames)processFrame(frame);
  }
  buffer+=decoder.decode();
  if(buffer.trim())processFrame(buffer);
  if(!finalResult)throw new Error("The live stream ended before GiGo confirmed the final response. Check saved workspace activity before retrying.");
  return finalResult;
 }finally{if(fallbackTimer)clearTimeout(fallbackTimer);}
}
async function send(text){
 if(!text.trim()||sendButton.disabled)return;
 bubble(text,"user");
 const wait=bubble("GiGo is thinking…","thinking");
 status.textContent="Working…";
 document.querySelector(".assistant-hero")?.classList.add("is-processing");
 document.querySelector(".jarvis-console")?.classList.add("is-active");
 document.querySelector("#console-state").textContent="PLANNING";
 document.querySelector("#execution-current").textContent="Understanding your request";
 document.querySelector("#reactor-caption").textContent="Preparing the next action";
 document.querySelector("#module-map-state").textContent="Routing request";
 resetExecutionView();
 document.querySelector("#console-state").textContent="PLANNING";
 document.querySelector("#execution-current").textContent="Understanding your request";
 sendButton.disabled=true;input.disabled=true;
 try{
  const result=await streamAssistantChat(text);
  conversation=result.conversation_id;
  wait.remove();bubble(result.message||"GiGo completed the request.");
  if(input.value.trim()===text)input.value="";
  const provider=result.provider||"AI provider",model=result.model||"";
  document.querySelector("#trace-provider").textContent=provider+" · "+model;
  document.querySelector("#console-state").textContent="COMPLETE";
  document.querySelector("#execution-current").textContent="Ready";
  document.querySelector("#reactor-caption").textContent="Response delivered";
  status.textContent="Connected · "+provider+(model?" · "+model:"");
  if(!executionSequence)document.querySelector("#tool-activity").innerHTML='<div class="trace-empty">No workspace tools were needed for this response.</div>';
  document.querySelector("#execution-progress-fill").style.width="100%";
  speak(result.message||"");
 }catch(e){
  const timedOut=e?.name==="TimeoutError"||e?.name==="AbortError"||String(e?.message||"").toLowerCase().includes("timed out");
  const message=timedOut?"The live request was interrupted or timed out. Completion is not confirmed. Check your saved conversation or workspace before sending it again.":(e?.message||"The connection was interrupted. Completion is not confirmed. Check your saved conversation or workspace before sending it again.");
  wait.className="chat-bubble assistant";wait.textContent=message;
  status.textContent="Execution not confirmed";
  document.querySelector("#console-state").textContent="INTERRUPTED";
  document.querySelector("#execution-current").textContent="Outcome not confirmed";
  document.querySelector("#reactor-caption").textContent="Review saved activity before retrying";
  document.querySelector("#module-map-state").textContent="Stream interrupted";
  document.querySelector("#workflow-summary").textContent="Interrupted · verify saved state";
  workflowRows.forEach(row=>setWorkflowStepStatus(row,"unknown",{module:"Stream"}));
 }finally{
  sendButton.disabled=false;input.disabled=false;
  document.querySelector(".assistant-hero")?.classList.remove("is-processing");
  document.querySelector(".jarvis-console")?.classList.remove("is-active");
 }
}
form.addEventListener("submit",e=>{e.preventDefault();const value=input.value.trim();send(value);});function setupSpeech(){
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SR){
  voiceBtn.disabled=true;voiceBtn.textContent="Voice input unavailable";
  status.textContent="Speech recognition is not available in this browser. Try a supported browser or use text chat.";
  if(voiceCancelBtn)voiceCancelBtn.hidden=true;
  return;
 }
 recognition=new SR();
 recognition.lang=navigator.language||"en-NG";
 recognition.interimResults=true;
 recognition.continuous=false;
 recognition.maxAlternatives=1;
 let finalText="",cancelled=false;
 recognition.onstart=()=>{
  listening=true;cancelled=false;finalText="";if(sendButton)sendButton.disabled=true;
  voiceBtn.classList.add("listening");voiceBtn.textContent="Stop listening";
  if(voiceCancelBtn)voiceCancelBtn.hidden=false;
  status.textContent="Listening. Your transcript will be shown for review before sending.";
 };
 recognition.onresult=e=>{
  let interim="";
  for(let i=e.resultIndex;i<e.results.length;i++){
   const transcript=e.results[i][0].transcript;
   if(e.results[i].isFinal)finalText+=transcript;
   else interim+=transcript;
  }
  input.value=(finalText+" "+interim).trim();
 };
 recognition.onerror=e=>{
  if(e.error==="aborted")return;
  status.textContent="Speech recognition: "+e.error+". You can edit the text or use the keyboard.";
 };
 recognition.onend=()=>{
  listening=false;if(sendButton)sendButton.disabled=false;voiceBtn.classList.remove("listening");voiceBtn.textContent="Start voice input";
  if(voiceCancelBtn)voiceCancelBtn.hidden=true;
  if(!cancelled&&input.value.trim())status.textContent="Transcript ready. Review or edit it, then tap Send.";
  else if(!cancelled)status.textContent="No speech captured. Try again or use text chat.";
 };
 voiceBtn.addEventListener("click",()=>{
  if(listening){recognition.stop();return;}
  finalText="";cancelled=false;input.value="";
  try{recognition.start();}
  catch{status.textContent="Microphone is busy or unavailable. Check browser permission and try again.";}
 });
 if(voiceCancelBtn)voiceCancelBtn.addEventListener("click",()=>{
  if(!listening)return;
  cancelled=true;finalText="";input.value="";
  try{recognition.abort();}catch{}
  status.textContent="Voice input cancelled.";
 });
}
setupSpeech();
if(stopSpeechBtn)stopSpeechBtn.addEventListener("click",()=>{window.speechSynthesis?.cancel();stopSpeechBtn.disabled=true;status.textContent="Speech stopped.";});
speakToggle.addEventListener("change",()=>{if(!speakToggle.checked){window.speechSynthesis?.cancel();if(stopSpeechBtn)stopSpeechBtn.disabled=true;}});api.request("/api/v1/assistant/providers").then(p=>{status.textContent=p.configured?"AI pool ready · "+p.providers.length+" providers":"AI provider pool not configured yet";}).catch(()=>status.textContent="Sign in to use GiGo.");document.querySelector("#clear-chat").addEventListener("click",()=>{feed.innerHTML='<div class="chat-bubble assistant">Hello. I am GiGo. Start by telling me what you want to accomplish.</div>';conversation=null;window.speechSynthesis?.cancel();});


async function restoreConversation(id){
  if(typeof id!=="string"||!id)return;
  try{
    status.textContent="Restoring saved conversation…";
    const messages=await api.request("/api/v1/messages?conversation_id="+encodeURIComponent(id));
    const rows=Array.isArray(messages)?messages:[];
    feed.textContent="";
    rows.filter(row=>row&&["user","assistant"].includes(row.role)&&typeof row.content==="string").forEach(row=>bubble(row.content,row.role==="user"?"user":"assistant"));
    if(!rows.length)bubble("This saved conversation has no messages yet.");
    conversation=id;
    if(historyPanel)historyPanel.hidden=true;
    window.speechSynthesis?.cancel();
    status.textContent="Saved conversation restored";
    document.querySelector("#console-state").textContent="HISTORY RESTORED";
    document.querySelector("#reactor-caption").textContent="SAVED CONVERSATION · READY";
  }catch(error){
    status.textContent="Could not restore saved conversation";
    bubble(error?.message||"GiGo could not load that conversation.","assistant");
  }
}
async function loadConversationHistory(){
  if(!conversationList)return;
  conversationList.textContent="Loading saved conversations…";
  try{
    const data=await api.request("/api/v1/conversations");
    const rows=Array.isArray(data)?data:[];
    conversationList.textContent="";
    if(!rows.length){
      const empty=document.createElement("p");empty.className="conversation-history-empty";empty.textContent="No saved conversations yet.";conversationList.appendChild(empty);return;
    }
    rows.forEach(row=>{
      const button=document.createElement("button");button.type="button";button.className="conversation-history-item";
      const title=document.createElement("strong");title.textContent=String(row.title||"Untitled conversation");
      const meta=document.createElement("small");const stamp=row.updated_at||row.created_at;const date=stamp?new Date(stamp):null;meta.textContent=(date&&!Number.isNaN(date.getTime())?date.toLocaleString():"Saved conversation")+" · Open";
      button.append(title,meta);button.addEventListener("click",()=>restoreConversation(String(row.id||"")));conversationList.appendChild(button);
    });
  }catch(error){
    conversationList.textContent="";
    const message=document.createElement("p");message.className="conversation-history-empty";message.textContent=error?.message||"Could not load saved conversations.";conversationList.appendChild(message);
  }
}
historyToggle?.addEventListener("click",()=>{
  if(!historyPanel)return;
  historyPanel.hidden=!historyPanel.hidden;
  if(!historyPanel.hidden)loadConversationHistory();
});
historyRefresh?.addEventListener("click",loadConversationHistory);
document.querySelector("#clear-chat").addEventListener("click",()=>{if(historyPanel)historyPanel.hidden=true;});

const historyFile=document.querySelector("#history-file"),historyButton=document.querySelector("#history-import-button"),historyStatus=document.querySelector("#history-import-status");
function chatGPTText(content){
  if(!content||typeof content!=="object")return "";
  if(Array.isArray(content.parts))return content.parts.map(part=>typeof part==="string"?part:(part&&typeof part.text==="string"?part.text:"")).filter(Boolean).join("\n").trim();
  if(typeof content.text==="string")return content.text.trim();
  return "";
}
function normalizeChatGPTConversation(conversation,index){
  const conversationId=String(conversation.id||conversation.conversation_id||"").trim();
  const mapping=conversation.mapping&&typeof conversation.mapping==="object"?conversation.mapping:{};
  const messages=Object.values(mapping).map(node=>node&&node.message).filter(Boolean).map(message=>{
    const role=message.author&&message.author.role;
    if(role!=="user"&&role!=="assistant")return null;
    const content=chatGPTText(message.content);
    if(!content)return null;
    const stamp=Number(message.create_time);
    return {id:String(message.id||"").trim(),role,content,created_at:Number.isFinite(stamp)&&stamp>0?new Date(stamp*1000).toISOString():undefined,_sort:Number.isFinite(stamp)?stamp:0};
  }).filter(message=>message&&message.id).sort((a,b)=>a._sort-b._sort).map(({_sort,...message})=>message);
  return {id:conversationId||"conversation-"+index,title:String(conversation.title||"Imported ChatGPT conversation").slice(0,160),created_at:Number.isFinite(Number(conversation.create_time))?new Date(Number(conversation.create_time)*1000).toISOString():undefined,messages};
}
async function importChatGPTHistory(){
  const selected=Array.from(historyFile?.files||[]);
  if(!selected.length){historyStatus.textContent="Choose one or more conversation JSON files first.";return;}
  if(selected.some(file=>file.size>200*1024*1024)){historyStatus.textContent="One of the selected files is over 200 MB. Split it into smaller JSON files.";return;}
  historyButton.disabled=true;historyFile.disabled=true;historyStatus.textContent="Reading export…";
  try{
    let conversationCount=0,messageCount=0,skippedCount=0,emptyCount=0;
    for(let fileIndex=0;fileIndex<selected.length;fileIndex++){
      const file=selected[fileIndex];
      historyStatus.textContent="Reading file "+(fileIndex+1)+" of "+selected.length+"…";
      const parsed=JSON.parse(await file.text());
      const conversations=Array.isArray(parsed)?parsed:(Array.isArray(parsed.conversations)?parsed.conversations:null);
      if(!conversations)throw new Error(file.name+" is not a supported ChatGPT conversations JSON file.");
      for(let i=0;i<conversations.length;i++){
        const conversation=normalizeChatGPTConversation(conversations[i],conversationCount+i);
        if(!conversation.messages.length){emptyCount++;continue;}
        for(let start=0;start<conversation.messages.length;start+=60){
          const batch=conversation.messages.slice(start,start+60);
          const result=await api.request("/api/v1/assistant/history/import",{method:"POST",body:JSON.stringify({chatgpt_conversation_id:conversation.id,title:conversation.title,created_at:conversation.created_at,messages:batch})});
          messageCount+=Number(result.imported||0);skippedCount+=Number(result.skipped_duplicates||0);
        }
        conversationCount++;
        historyStatus.textContent="Processed "+conversationCount+" conversations · "+messageCount+" messages saved";
      }
    }
    historyStatus.textContent="Finished: "+conversationCount+" conversations processed, "+messageCount+" messages imported, "+skippedCount+" duplicates skipped, "+emptyCount+" empty conversations skipped.";
    historyFile.value="";
  }catch(error){historyStatus.textContent="Import stopped: "+(error?.message||"Unknown error")+". You can safely select the same files again; already saved messages will be skipped.";}
  finally{historyButton.disabled=false;historyFile.disabled=false;}
}
historyButton?.addEventListener("click",importChatGPTHistory);
