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
async function send(text){
 if(!text.trim()||sendButton.disabled)return;
 bubble(text,"user");
 const wait=bubble("GiGo is thinking…","thinking");
 status.textContent="Processing your request. Keep this page open until it finishes.";
 document.querySelector(".assistant-hero")?.classList.add("is-processing");
 document.querySelector(".jarvis-console")?.classList.add("is-active");
 document.querySelector("#console-state").textContent="PROCESSING";
 document.querySelector("#reactor-caption").textContent="ANALYSING REQUEST · ROUTING INTELLIGENCE";
 sendButton.disabled=true;
 input.disabled=true;
 try{
  const requestSignal=typeof AbortSignal!=="undefined"&&typeof AbortSignal.timeout==="function"?AbortSignal.timeout(180000):undefined;
  const result=await api.request("/api/v1/assistant/chat",{method:"POST",body:JSON.stringify({message:text,conversation_id:conversation}),signal:requestSignal});
  conversation=result.conversation_id;
  wait.remove();
  bubble(result.message);
  if(input.value.trim()===text)input.value="";
  const trace=document.querySelector("#tool-activity");
  const traceCount=document.querySelector("#tool-count");
  const consoleState=document.querySelector("#console-state");
  const reactorCaption=document.querySelector("#reactor-caption");
  if(trace){
   trace.innerHTML="";
   const calls=Array.isArray(result.tool_activity)?result.tool_activity:[];
   if(traceCount)traceCount.textContent=calls.length+" operation"+(calls.length===1?"":"s");
   if(!calls.length)trace.textContent="No tools were needed for this response. GiGo answered directly.";
   calls.forEach(call=>{
    const row=document.createElement("div");
    row.className="trace-item";
    const dot=document.createElement("i");
    dot.className="trace-dot "+(call.status==="failed"?"failed":"done");
    const label=document.createElement("span");
    label.textContent=String(call.name||"workspace_tool").replace(/_/g," ");
    const resultLabel=document.createElement("small");
    resultLabel.textContent=call.status==="failed"?"FAILED":"COMPLETE";
    row.append(dot,label,resultLabel);
    trace.appendChild(row);
   });
  }
  if(consoleState)consoleState.textContent="OPERATIONS COMPLETE";
  if(reactorCaption)reactorCaption.textContent="INTELLIGENCE CORE · RESPONSE READY";
  const providerLabel=document.querySelector("#trace-provider");
  if(providerLabel)providerLabel.textContent=(result.provider||"AI")+" · "+(result.model||"");
  status.textContent="Connected · "+(result.provider||"AI provider")+" · "+(result.model||"")+(result.key_id?" · key "+result.key_id:"");
  speak(result.message);
 }catch(e){
  const timedOut=e?.name==="TimeoutError"||String(e?.message||"").toLowerCase().includes("timed out");
  const message=timedOut
   ?"The request took too long. GiGo may still have completed it, but the reply did not reach this page. Check your saved conversation or workspace before sending it again."
   :(e?.message||"The connection was interrupted. GiGo may still have completed the request; check your saved conversation or workspace before retrying.");
  wait.className="chat-bubble assistant";
  wait.textContent=message;
  status.textContent=timedOut?"Response timed out · completion not confirmed":"Connection interrupted · completion not confirmed";
  document.querySelector("#console-state").textContent="RESPONSE NOT CONFIRMED";
  document.querySelector("#reactor-caption").textContent="CHECK SAVED WORK BEFORE RETRYING";
  const trace=document.querySelector("#tool-activity");
  if(trace)trace.textContent="The request outcome is unknown. Tool execution was not confirmed by this page.";
 }finally{
  sendButton.disabled=false;
  input.disabled=false;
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
