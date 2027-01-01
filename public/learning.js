const api=window.GIGO_API,status=document.querySelector("#learning-status"),select=document.querySelector("#learning-project-select"),list=document.querySelector("#learning-task-list"),progress=document.querySelector("#learning-progress"),projectForm=document.querySelector("#learning-project-form"),taskForm=document.querySelector("#learning-task-form");
let projects=[],tasks=[];
const path=[
 ["Define the learning outcome","Write a clear skill outcome and how you will demonstrate it.","high"],
 ["Assess your starting point","Record what you already know and identify gaps.","normal"],
 ["Choose trusted learning resources","Select a course, documentation, books or tutorials; verify quality and access.","high"],
 ["Break the curriculum into weekly topics","Turn the material into manageable learning blocks.","normal"],
 ["Practise with exercises","Complete small exercises and record mistakes.","high"],
 ["Build a practical project","Apply the new skill to a real deliverable or portfolio project.","high"],
 ["Review and test your knowledge","Use quizzes, spaced recall or explain the topic from memory.","normal"],
 ["Reflect and plan the next level","Record progress, remaining gaps and the next learning goal.","normal"]
];
function current(){return projects.find(p=>p.id===select.value)||null;}
async function load(){try{[projects,tasks]=await Promise.all([api.request("/api/v1/projects"),api.request("/api/v1/tasks")]);projects=(Array.isArray(projects)?projects:[]).filter(p=>String(p.name||"").startsWith("Learning: "));tasks=Array.isArray(tasks)?tasks:[];const old=select.value;select.innerHTML='<option value="">Choose a plan</option>'+projects.map(p=>'<option value="'+api.esc(p.id)+'">'+api.esc(p.name.replace("Learning: ",""))+'</option>').join("");if(projects.some(p=>p.id===old))select.value=old;render();status.textContent=projects.length+" learning plan(s) · "+tasks.length+" workspace task(s) loaded.";}catch(e){status.textContent="Learning workspace unavailable: "+e.message;}}
function render(){const p=current(),rows=p?tasks.filter(t=>t.project_id===p.id):[],done=rows.filter(t=>t.status==="done").length;progress.textContent=rows.length?Math.round(done/rows.length*100)+"% complete":"No milestones";list.innerHTML=p?(rows.map(t=>'<article class="data-card"><div><strong>'+api.esc(t.title)+'</strong><p>'+api.esc(t.description||"")+'</p><small>'+api.esc(t.priority||"normal")+' priority</small></div><select data-learning-status="'+api.esc(t.id)+'"><option value="todo" '+(t.status==="todo"?"selected":"")+'>To do</option><option value="in_progress" '+(t.status==="in_progress"?"selected":"")+'>In progress</option><option value="blocked" '+(t.status==="blocked"?"selected":"")+'>Blocked</option><option value="done" '+(t.status==="done"?"selected":"")+'>Done</option><option value="cancelled" '+(t.status==="cancelled"?"selected":"")+'>Cancelled</option></select></article>').join("")||'<div class="empty-card">No study milestones yet.</div>'):'<div class="empty-card">Choose a learning plan to view its milestones.</div>';}
select.addEventListener("change",render);
list.addEventListener("change",async e=>{const s=e.target.closest("[data-learning-status]");if(!s)return;s.disabled=true;try{await api.request("/api/v1/tasks?id="+encodeURIComponent(s.dataset.learningStatus),{method:"PATCH",body:JSON.stringify({status:s.value})});await load();}catch(err){status.textContent="Could not update milestone: "+err.message;s.disabled=false;}});
projectForm.addEventListener("submit",async e=>{e.preventDefault();const b=projectForm.querySelector("button");b.disabled=true;try{const rows=await api.request("/api/v1/projects",{method:"POST",body:JSON.stringify({name:"Learning: "+document.querySelector("#learning-name").value.trim(),description:document.querySelector("#learning-description").value.trim()||"Learning plan managed in GiGo."})});const p=Array.isArray(rows)?rows[0]:rows;projectForm.reset();await load();if(p?.id){select.value=p.id;render();}status.textContent="Learning plan created.";}catch(err){status.textContent="Could not create plan: "+err.message;}finally{b.disabled=false;}});
document.querySelector("#create-learning-path").addEventListener("click",async()=>{const p=current();if(!p){status.textContent="Choose a learning plan first.";return;}const b=document.querySelector("#create-learning-path");b.disabled=true;try{const existing=new Set(tasks.filter(t=>t.project_id===p.id).map(t=>String(t.title||"").toLowerCase()));const missing=path.filter(x=>!existing.has(("study: "+x[0]).toLowerCase()));for(const [title,description,priority] of missing)await api.request("/api/v1/tasks",{method:"POST",body:JSON.stringify({project_id:p.id,title:"Study: "+title,description,priority})});await load();status.textContent=missing.length?missing.length+" study milestones created.":"The standard study path already exists.";}catch(err){status.textContent="Could not create study path: "+err.message;}finally{b.disabled=false;}});
taskForm.addEventListener("submit",async e=>{e.preventDefault();const p=current();if(!p){status.textContent="Choose a learning plan before adding a milestone.";return;}const b=taskForm.querySelector("button");b.disabled=true;try{await api.request("/api/v1/tasks",{method:"POST",body:JSON.stringify({project_id:p.id,title:"Study: "+document.querySelector("#learning-task-title").value.trim(),description:document.querySelector("#learning-task-description").value.trim()||null,priority:document.querySelector("#learning-task-priority").value})});taskForm.reset();await load();status.textContent="Learning milestone saved.";}catch(err){status.textContent="Could not save milestone: "+err.message;}finally{b.disabled=false;}});
load();
const purchasedCourseList=document.querySelector("#purchased-course-list");
const purchasedCourseStatus=document.querySelector("#purchased-course-status");
function renderPurchasedCourses(rows){
 const courses=Array.isArray(rows)?rows:[];
 if(!courses.length){purchasedCourseList.innerHTML='<div class="empty-card">No purchased courses are linked to this verified email yet.</div>';return;}
 purchasedCourseList.innerHTML=courses.map(enrollment=>{
  const course=Array.isArray(enrollment.creator_courses)?enrollment.creator_courses[0]:enrollment.creator_courses;
  if(!course)return "";
  const modules=Array.isArray(course.creator_course_modules)?course.creator_course_modules:[];
  return '<article class="data-card"><div><strong>'+api.esc(course.title||"Purchased course")+'</strong><p>'+api.esc(course.promised_outcome||course.subtitle||"Your guided learning course")+'</p><div class="course-module-list">'+modules.sort((a,b)=>a.position-b.position).map(module=>{
   const lessons=Array.isArray(module.creator_course_lessons)?module.creator_course_lessons:[];
   return '<section class="course-module"><h4>'+api.esc(module.title)+'</h4>'+lessons.sort((a,b)=>a.position-b.position).map(lesson=>'<div class="course-lesson"><div><strong>'+api.esc(lesson.title)+'</strong><p>'+api.esc(lesson.objective||"")+'</p><small>'+api.esc(String(lesson.estimated_minutes||10))+' min</small></div><button class="secondary-button" type="button" data-course-progress data-enrollment="'+api.esc(enrollment.id)+'" data-lesson="'+api.esc(lesson.id)+'">Mark complete</button></div>').join("")+'</section>';
  }).join("")+'</div></div></article>';
 }).join("");
}
async function loadPurchasedCourses(){
 purchasedCourseStatus.textContent="Checking verified purchases…";
 try{
  const result=await api.request("/api/v1/creator/learner/courses");
  const rows=result&&Array.isArray(result.courses)?result.courses:[];
  renderPurchasedCourses(rows);
  purchasedCourseStatus.textContent=(Number(result?.claimed_entitlements||0)>0?result.claimed_entitlements+" purchase(s) linked. ":"")+rows.length+" active course(s) available.";
 }catch(error){
  purchasedCourseList.innerHTML='<div class="empty-card">Purchased courses could not be loaded.</div>';
  purchasedCourseStatus.textContent=error.message||"Verify your checkout email and try again.";
 }
}
document.querySelector("#refresh-purchased-courses").addEventListener("click",loadPurchasedCourses);
purchasedCourseList.addEventListener("click",async event=>{
 const button=event.target.closest("[data-course-progress]");if(!button)return;
 button.disabled=true;const original=button.textContent;button.textContent="Saving…";
 try{
  await api.request("/api/v1/creator/learner/progress",{method:"POST",body:JSON.stringify({
   enrollment_id:button.dataset.enrollment,lesson_key:button.dataset.lesson,status:"completed",percent_complete:100
  })});
  button.textContent="Completed";button.classList.add("status-pill");
 }catch(error){button.textContent=original;purchasedCourseStatus.textContent=error.message||"Could not save course progress.";}
 finally{button.disabled=false;}
});
loadPurchasedCourses();
