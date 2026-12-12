/* CivicVoice AI - browser-only hackathon prototype.
   Demo credentials: citizen/citizen123, admin/admin123, dept/dept123.
   Data is saved in localStorage on this device only. */
const DB_KEY = "civicvoice_demo_v1";
const SESSION_KEY = "civicvoice_session_v1";
const accounts = {
  citizen:{password:"citizen123",name:"Alex Morgan",role:"citizen"},
  admin:{password:"admin123",name:"City Administrator",role:"admin"},
  dept:{password:"dept123",name:"Roads & Sanitation Team",role:"department"}
};
const departments = ["Roads & Public Works","Sanitation","Water Supply","Electricity","Drainage","Parks & Public Spaces","Other"];
const categories = ["Road Damage","Garbage Overflow","Streetlight Issue","Water Leakage","Drainage Blockage","Public Park","Other"];
let currentUser = null;
let activePage = "overview";
let searchText = "";
let statusFilter = "all";
let categoryFilter = "all";
let pendingPhoto = "";
let pendingEvidence = "";

const $ = (id)=>document.getElementById(id);
const escapeHTML = (value="") => String(value).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const getDB = () => {
  try { return JSON.parse(localStorage.getItem(DB_KEY)) || {complaints:[],activity:[]}; }
  catch { return {complaints:[],activity:[]}; }
};
const saveDB = db => localStorage.setItem(DB_KEY,JSON.stringify(db));
const makeId = () => "CV-" + Date.now().toString().slice(-7) + Math.floor(Math.random()*9);
const dateLabel = value => value ? new Date(value).toLocaleString([], {dateStyle:"medium",timeStyle:"short"}) : "—";
const today = () => new Date().toLocaleDateString([], {weekday:"short",day:"numeric",month:"short",year:"numeric"});
function seedData(){
  const db=getDB();
  if(db.complaints.length) return;
  const now=Date.now();
  db.complaints=[
    {id:"CV-2408101",title:"Large pothole near school entrance",description:"A deep pothole is affecting vehicles and pedestrians near the school entrance.",category:"Road Damage",priority:"High",status:"In Progress",department:"Roads & Public Works",location:"12 Lake View Road",reporter:"Alex Morgan",reporterUser:"citizen",createdAt:new Date(now-86400000*2).toISOString(),photo:"",feedback:"",updates:[{status:"Submitted",note:"Complaint received.",at:new Date(now-86400000*2).toISOString()},{status:"Assigned",note:"Assigned to Roads & Public Works.",at:new Date(now-86400000).toISOString()},{status:"In Progress",note:"Inspection is underway.",at:new Date(now-3600000*5).toISOString()}]},
    {id:"CV-2408102",title:"Garbage bins overflowing",description:"Waste bins at the market corner are full and need collection.",category:"Garbage Overflow",priority:"Medium",status:"Assigned",department:"Sanitation",location:"Market Street, Ward 4",reporter:"Alex Morgan",reporterUser:"citizen",createdAt:new Date(now-86400000).toISOString(),photo:"",feedback:"",updates:[{status:"Submitted",note:"Complaint received.",at:new Date(now-86400000).toISOString()},{status:"Assigned",note:"Assigned to Sanitation.",at:new Date(now-3600000*10).toISOString()}]},
    {id:"CV-2408103",title:"Streetlight not working",description:"Streetlight is not working on the pedestrian lane.",category:"Streetlight Issue",priority:"Low",status:"Resolved",department:"Electricity",location:"Green Park 2nd Cross",reporter:"Alex Morgan",reporterUser:"citizen",createdAt:new Date(now-86400000*5).toISOString(),photo:"",feedback:"Helpful",updates:[{status:"Submitted",note:"Complaint received.",at:new Date(now-86400000*5).toISOString()},{status:"Resolved",note:"Light repaired and checked.",at:new Date(now-86400000*3).toISOString()}]}
  ];
  db.activity=[{text:"Demo complaints loaded",at:new Date().toISOString()}];saveDB(db);
}
function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2600)}
function showLogin(){ $("loginView").classList.remove("hidden");$("appView").classList.add("hidden"); }
function showApp(user){
  currentUser=user;
  $("languageSelect").value=currentLanguage;
  applyOverdueEscalations();
  updateNotificationCount();$("loginView").classList.add("hidden");$("appView").classList.remove("hidden");
  $("sideUserName").textContent=user.name;$("sideUserRole").textContent=roleName(user.role);
  $("userAvatar").textContent=user.name[0].toUpperCase();$("topAvatar").textContent=user.name[0].toUpperCase();
  $("todayLabel").textContent=today();buildNav();navigate("overview");
}
const translations = {
  en:{overview:"Overview",report:"Report an issue",my:"My complaints",all:"All complaints",analytics:"Analytics",departments:"Departments",assigned:"Assigned work",completed:"Completed work",welcome:"Your civic dashboard",newReport:"Report a public issue",search:"Search complaints..."},
  kn:{overview:"ಅವಲೋಕನ",report:"ಸಮಸ್ಯೆ ವರದಿ",my:"ನನ್ನ ದೂರುಗಳು",all:"ಎಲ್ಲಾ ದೂರುಗಳು",analytics:"ವಿಶ್ಲೇಷಣೆ",departments:"ಇಲಾಖೆಗಳು",assigned:"ನಿಯೋಜಿತ ಕೆಲಸ",completed:"ಪೂರ್ಣಗೊಂಡ ಕೆಲಸ",welcome:"ನಿಮ್ಮ ನಾಗರಿಕ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್",newReport:"ಸಾರ್ವಜನಿಕ ಸಮಸ್ಯೆ ವರದಿ",search:"ದೂರುಗಳನ್ನು ಹುಡುಕಿ..."},
  hi:{overview:"अवलोकन",report:"समस्या दर्ज करें",my:"मेरी शिकायतें",all:"सभी शिकायतें",analytics:"विश्लेषण",departments:"विभाग",assigned:"सौंपा गया काम",completed:"पूरा हुआ काम",welcome:"आपका नागरिक डैशबोर्ड",newReport:"सार्वजनिक समस्या दर्ज करें",search:"शिकायतें खोजें..."},
  ta:{overview:"கண்ணோட்டம்",report:"பிரச்சினையைப் புகாரளி",my:"என் புகார்கள்",all:"அனைத்து புகார்கள்",analytics:"பகுப்பாய்வு",departments:"துறைகள்",assigned:"ஒதுக்கப்பட்ட பணி",completed:"முடிக்கப்பட்ட பணி",welcome:"உங்கள் குடிமக்கள் பலகை",newReport:"பொது பிரச்சினையைப் புகாரளி",search:"புகார்களைத் தேடு..."},
  te:{overview:"అవలోకనం",report:"సమస్యను నివేదించండి",my:"నా ఫిర్యాదులు",all:"అన్ని ఫిర్యాదులు",analytics:"విశ్లేషణ",departments:"విభాగాలు",assigned:"కేటాయించిన పని",completed:"పూర్తయిన పని",welcome:"మీ పౌర డాష్‌బోర్డ్",newReport:"ప్రజా సమస్యను నివేదించండి",search:"ఫిర్యాదులను వెతకండి..."}
};
let currentLanguage="en";
function tr(key){return (translations[currentLanguage]||translations.en)[key]||translations.en[key]||key;}
function applyLanguage(){
  const labels={overview:tr("overview"),new:tr("report"),"my-reports":tr("my"),"all-reports":tr("all"),analytics:tr("analytics"),departments:tr("departments"),assigned:tr("assigned"),completed:tr("completed")};
  document.querySelectorAll("[data-page]").forEach(btn=>{const key=btn.dataset.page;const icon=btn.querySelector(".nav-icon")?.outerHTML||"";btn.innerHTML=icon+(labels[key]||key)});
  const titleKeys={overview:"overview",new:"report","my-reports":"my","all-reports":"all",analytics:"analytics",departments:"departments",assigned:"assigned",completed:"completed"};
  if(titleKeys[activePage])$("pageTitle").textContent=tr(titleKeys[activePage]);
}
function applyOverdueEscalations(){
  const db=getDB();let changed=false;const cutoff=Date.now()-3*24*60*60*1000;
  db.complaints.forEach(c=>{
    if(c.status!=="Resolved"&&new Date(c.createdAt).getTime()<cutoff&&!c.escalated){
      c.escalated=true;c.escalatedAt=new Date().toISOString();changed=true;
      c.updates=c.updates||[];c.updates.push({status:c.status,note:"Automatically flagged for administrator review because it has remained open for more than 3 days.",at:c.escalatedAt});
    }
  });
  if(changed){db.activity.unshift({text:"Overdue complaints escalated for review",at:new Date().toISOString()});saveDB(db);}
}
function getNotifications(){
  const items=complaintsForRole();const notes=[];
  items.forEach(c=>{
    if(c.escalated)notes.push({text:`${c.id} is overdue and flagged for review.`,at:c.escalatedAt||c.createdAt});
    const latest=(c.updates||[]).slice(-1)[0];
    if(latest)notes.push({text:`${c.id}: ${latest.note}`,at:latest.at});
  });
  return notes.sort((a,b)=>new Date(b.at)-new Date(a.at)).slice(0,8);
}
function updateNotificationCount(){
  const el=$("notificationCount");if(el)el.textContent=getNotifications().length;
}
function toggleNotifications(){
  const old=$("notificationPop");if(old){old.remove();return}
  const pop=document.createElement("div");pop.className="notification-pop";pop.id="notificationPop";
  const notes=getNotifications();
  pop.innerHTML=`<h3>Notifications</h3>${notes.length?notes.map(n=>`<div class="notification-item">${escapeHTML(n.text)}<small>${dateLabel(n.at)}</small></div>`).join(""):'<p class="muted">No notifications yet.</p>'}`;
  document.body.appendChild(pop);
}
function roleName(role){return role==="admin"?"Administrator portal":role==="department"?"Department portal":"Citizen portal"}
function buildNav(){
  const common=[["overview","▦","Overview"]];
  const items=currentUser.role==="citizen"
    ? [...common,["new","＋","Report an issue"],["my-reports","▤","My complaints"]]
    : currentUser.role==="admin"
      ? [...common,["all-reports","▤","All complaints"],["analytics","▥","Analytics"],["departments","▣","Departments"]]
      : [...common,["assigned","◷","Assigned work"],["completed","✓","Completed work"]];
  $("mainNav").innerHTML=items.map(([key,icon,label])=>`<button class="nav-link ${activePage===key?"active":""}" data-page="${key}"><span class="nav-icon">${icon}</span>${label}</button>`).join("");
  $("mainNav").querySelectorAll("[data-page]").forEach(btn=>btn.addEventListener("click",()=>navigate(btn.dataset.page)));
  applyLanguage();
}
function navigate(page){
  activePage=page;buildNav();$("sidebar").classList.remove("open");
  const titles={overview:"Overview",new:"Report an issue","my-reports":"My complaints","all-reports":"All complaints",analytics:"Analytics",departments:"Departments",assigned:"Assigned work",completed:"Completed work"};
  $("pageTitle").textContent=titles[page]||"Overview";
  $("topEyebrow").textContent=roleName(currentUser.role).toUpperCase();
  if(page==="overview") renderOverview();
  else if(page==="new") renderNewComplaint();
  else if(page==="my-reports") renderCitizenReports();
  else if(page==="all-reports") renderAllReports();
  else if(page==="analytics") renderAnalytics();
  else if(page==="departments") renderDepartments();
  else if(page==="assigned"||page==="completed") renderDepartmentWork(page);
}
function complaintsForRole(){
  const all=getDB().complaints;
  if(currentUser.role==="citizen")return all.filter(c=>c.reporterUser==="citizen");
  if(currentUser.role==="department")return currentUser.department?all.filter(c=>c.department===currentUser.department):all;
  return all;
}
function statsHTML(items){
  const total=items.length,open=items.filter(c=>c.status!=="Resolved").length,resolved=items.filter(c=>c.status==="Resolved").length,urgent=items.filter(c=>["High","Urgent"].includes(c.priority)&&c.status!=="Resolved").length;
  return `<div class="stat-grid">
    <div class="stat-card"><div class="stat-head">Total complaints <span class="stat-icon">▤</span></div><div class="stat-value">${total}</div><div class="stat-foot">All recorded reports</div></div>
    <div class="stat-card"><div class="stat-head">Open complaints <span class="stat-icon">◷</span></div><div class="stat-value">${open}</div><div class="stat-foot">Awaiting completion</div></div>
    <div class="stat-card"><div class="stat-head">Resolved <span class="stat-icon">✓</span></div><div class="stat-value">${resolved}</div><div class="stat-foot"><span class="positive">Completed</span> and recorded</div></div>
    <div class="stat-card"><div class="stat-head">High priority <span class="stat-icon">⚑</span></div><div class="stat-value">${urgent}</div><div class="stat-foot">Needs prompt review</div></div>
  </div>`;
}
function statusClass(s){return s.toLowerCase().replace(/\s+/g,"-")}
function statusPill(s){return `<span class="status ${statusClass(s)}">${escapeHTML(s)}</span>`}
function priorityPill(p){return `<span class="priority ${p.toLowerCase()}">${escapeHTML(p)}</span>`}
function tableRows(items,showReporter=false){
  if(!items.length)return `<tr><td colspan="8"><div class="empty-state"><strong>No complaints found</strong>Try changing your filters or submit a new report.</div></td></tr>`;
  return items.map(c=>`<tr>
    <td><span class="id-text">${escapeHTML(c.id)}</span></td>
    <td><strong>${escapeHTML(c.title)}</strong><br><span class="hint">${escapeHTML(c.category)}</span></td>
    ${showReporter?`<td>${escapeHTML(c.reporter)}</td>`:""}
    <td>${escapeHTML(c.department||"Unassigned")}</td><td>${priorityPill(c.priority)}</td><td>${statusPill(c.status)}</td>
    <td>${dateLabel(c.createdAt)}</td><td><button class="btn secondary small" data-view="${escapeHTML(c.id)}">View</button></td>
  </tr>`).join("");
}
function attachViewButtons(){document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>openComplaint(b.dataset.view)))}
function renderOverview(){
  const items=complaintsForRole();const latest=[...items].sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)).slice(0,5);
  $("pageContent").innerHTML=`
    <div class="welcome-row"><div><h3>Hello, ${escapeHTML(currentUser.name.split(" ")[0])} 👋</h3><p>Here is what's happening with public service requests today.</p></div>
      ${currentUser.role==="citizen"?'<button class="btn primary" id="quickReport">＋ Report a problem</button>':''}</div>
    ${statsHTML(items)}
    <div class="dashboard-grid">
      <section class="panel"><div class="panel-head"><div><h3>Complaint activity</h3><p>Reports created over the last 7 days</p></div><span class="status submitted">LIVE DEMO DATA</span></div><div class="chart-wrap"><canvas id="activityChart" aria-label="Complaints over the last seven days"></canvas></div></section>
      <section class="panel"><div class="panel-head"><div><h3>Issue categories</h3><p>Distribution of recorded complaints</p></div></div><div class="category-list" id="categoryBars"></div></section>
    </div>
    <section class="table-card"><div class="table-head"><h3>Recent complaints</h3><button class="text-button" id="seeAll">View all →</button></div><div class="table-scroll"><table><thead><tr><th>Reference</th><th>Issue</th>${currentUser.role!=="citizen"?"<th>Reported by</th>":""}<th>Department</th><th>Priority</th><th>Status</th><th>Submitted</th><th>Action</th></tr></thead><tbody>${tableRows(latest,currentUser.role!=="citizen")}</tbody></table></div></section>`;
  $("quickReport")?.addEventListener("click",()=>navigate("new"));$("seeAll").addEventListener("click",()=>navigate(currentUser.role==="citizen"?"my-reports":currentUser.role==="admin"?"all-reports":"assigned"));
  attachViewButtons();drawActivity(items);drawCategories(items);
}
function drawActivity(items){
  const canvas=$("activityChart");if(!canvas)return;const rect=canvas.getBoundingClientRect();const ratio=window.devicePixelRatio||1;canvas.width=rect.width*ratio;canvas.height=rect.height*ratio;
  const ctx=canvas.getContext("2d");ctx.scale(ratio,ratio);const w=rect.width,h=rect.height,pad=28;
  const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-(6-i));return d});
  const values=days.map(d=>items.filter(c=>{const x=new Date(c.createdAt);return x.toDateString()===d.toDateString()}).length);
  const max=Math.max(4,...values);ctx.font="10px DM Sans";ctx.fillStyle="#8a96a9";ctx.strokeStyle="#edf0f5";ctx.lineWidth=1;
  for(let i=0;i<4;i++){const y=pad+(h-pad*1.5)*i/3;ctx.beginPath();ctx.moveTo(pad,y);ctx.lineTo(w-8,y);ctx.stroke();ctx.fillText(String(Math.round(max*(1-i/3))),3,y+3)}
  const pts=values.map((v,i)=>({x:pad+(w-pad-20)*i/6,y:h-pad-(h-pad*2)*v/max}));
  const grad=ctx.createLinearGradient(0,20,0,h);grad.addColorStop(0,"rgba(65,105,225,.22)");grad.addColorStop(1,"rgba(65,105,225,0)");
  ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.lineTo(pts[6].x,h-pad);ctx.lineTo(pts[0].x,h-pad);ctx.closePath();ctx.fillStyle=grad;ctx.fill();
  ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.strokeStyle="#4169e1";ctx.lineWidth=2.5;ctx.stroke();
  pts.forEach((p,i)=>{ctx.beginPath();ctx.arc(p.x,p.y,3.5,0,Math.PI*2);ctx.fillStyle="#fff";ctx.fill();ctx.strokeStyle="#4169e1";ctx.lineWidth=2;ctx.stroke();ctx.fillStyle="#8a96a9";ctx.font="9px DM Sans";ctx.textAlign="center";ctx.fillText(days[i].toLocaleDateString([],{weekday:"short"}),p.x,h-7)});
}
function drawCategories(items){
  const el=$("categoryBars");if(!el)return;const counts=categories.map(c=>({name:c,count:items.filter(x=>x.category===c).length})).filter(x=>x.count).sort((a,b)=>b.count-a.count);
  el.innerHTML=counts.length?counts.slice(0,6).map(x=>`<div class="category-row"><span>${escapeHTML(x.name)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.max(5,x.count/Math.max(1,items.length)*100)}%"></div></div><strong>${x.count}</strong></div>`).join(""):'<div class="empty-state">No category data yet.</div>';
}
function renderNewComplaint(){
  pendingPhoto="";
  $("pageContent").innerHTML=`
  <div class="welcome-row"><div><h3>Report a public issue</h3><p>Share clear details so the relevant team can investigate.</p></div></div>
  <div class="form-layout"><section class="form-card"><h3>Complaint details</h3><p>Fields marked with * are required.</p>
    <form id="complaintForm" class="form-grid">
      <div class="field full"><label for="issueTitle">Complaint title *</label><input id="issueTitle" maxlength="90" placeholder="Example: Pothole near the bus stop" required></div>
      <div class="field"><label for="issueCategory">Issue category *</label><select id="issueCategory" required><option value="auto">Let AI suggest a category</option>${categories.map(c=>`<option>${c}</option>`).join("")}</select></div>
      <div class="field"><label for="issueLocation">Location / landmark *</label><input id="issueLocation" maxlength="140" placeholder="Street, area or landmark" required></div>
      <div class="field full"><label for="issueDescription">Description *</label><textarea id="issueDescription" maxlength="1000" placeholder="Describe what happened, where it is and who may be affected..." required></textarea><span class="hint">Avoid including private information about other people.</span></div>
      <div class="field"><label for="issuePhoto">Upload photograph (optional)</label><input id="issuePhoto" type="file" accept="image/*"><span class="hint">Choose a small image. It stays in this browser.</span><img id="photoPreview" class="photo-preview hidden" alt="Selected complaint photograph"></div>
      <div class="field"><label for="contactName">Your display name</label><input id="contactName" value="${escapeHTML(currentUser.name)}" maxlength="60"></div>
      <div class="field full"><div class="ai-box"><h4>✦ AI complaint assistant</h4><p id="aiExplanation">Rule-based demo assistant: it analyses your written description to suggest a category, department and priority. Uploaded photos are evidence only; image recognition requires a trained model/API.</p><div class="ai-result" id="aiResult"><span>Category: awaiting details</span><span>Priority: awaiting details</span></div></div></div>
      <div class="field full"><button class="btn primary" type="submit">Submit complaint <span>→</span></button></div>
    </form></section>
    <aside class="side-info"><div class="info-card"><h4>What happens next?</h4><ul><li>Your report receives a unique reference number.</li><li>An administrator reviews and assigns it.</li><li>The department updates progress.</li><li>You can track the status in My complaints.</li></ul></div>
      <div class="info-card"><h4>Priority guidance</h4><div class="priority-guide"><div><b style="color:#16845f">Low</b>Routine issue with limited immediate impact.</div><div><b style="color:#b87918">Medium</b>Issue affecting a public area or service.</div><div><b style="color:#c63e4b">High</b>Potential safety risk or major disruption.</div></div></div>
      <div class="info-card"><h4>Responsible reporting</h4><p>Only report genuine public issues. Do not upload sensitive personal details, faces or private documents.</p></div>
    </aside></div>`;
  $("issuePhoto").addEventListener("change",handlePhoto);
  ["issueTitle","issueDescription","issueCategory"].forEach(id=>$(id).addEventListener("input",updateAI));
  $("complaintForm").addEventListener("submit",submitComplaint);
}
function handlePhoto(e){
  const file=e.target.files[0];if(!file)return;if(!file.type.startsWith("image/")){toast("Please choose an image file.");return}
  if(file.size>900000){toast("Please choose an image smaller than 900 KB.");e.target.value="";return}
  const reader=new FileReader();reader.onload=()=>{pendingPhoto=reader.result;$("photoPreview").src=pendingPhoto;$("photoPreview").classList.remove("hidden")};reader.readAsDataURL(file);
}
function analyzeComplaint(title,description,selectedCategory){
  const text=(title+" "+description).toLowerCase();
  const rules=[
    {category:"Road Damage",dept:"Roads & Public Works",words:["pothole","road","crack","footpath","pavement","traffic sign"]},
    {category:"Garbage Overflow",dept:"Sanitation",words:["garbage","rubbish","waste","bin","dump","litter"]},
    {category:"Streetlight Issue",dept:"Electricity",words:["streetlight","street light","lamp","dark road","electric pole"]},
    {category:"Water Leakage",dept:"Water Supply",words:["water leak","leakage","pipe burst","water flowing","tap leak"]},
    {category:"Drainage Blockage",dept:"Drainage",words:["drain","sewage","blocked","overflow","stagnant water"]},
    {category:"Public Park",dept:"Parks & Public Spaces",words:["park","playground","garden","bench"]}
  ];
  const found=rules.find(r=>r.words.some(word=>text.includes(word)));
  const category=selectedCategory&&selectedCategory!=="Other"&&selectedCategory!=="auto"?selectedCategory:(found?.category||"Other");
  const mapping=rules.find(r=>r.category===category);
  const urgentWords=["accident","danger","injury","exposed wire","fire","collapse","school entrance","blocking emergency"];
  const high=urgentWords.some(w=>text.includes(w));
  const medium=["overflow","blocked","broken","leak","pothole","not working"].some(w=>text.includes(w));
  const priority=high?"High":medium?"Medium":"Low";
  return {category,department:mapping?.dept||found?.dept||"Other",priority,reason:high?"Safety-related keywords detected; administrator review is recommended.":medium?"Service disruption keywords detected; review the suggested medium priority.":"No strong urgency keywords detected; routine review is suggested."};
}
function updateAI(){
  const a=analyzeComplaint($("issueTitle").value,$("issueDescription").value,$("issueCategory").value);
  $("aiExplanation").textContent=a.reason+" This is a rule-based suggestion, not an emergency assessment.";
  $("aiResult").innerHTML=`<span>Category: ${escapeHTML(a.category)}</span><span>Department: ${escapeHTML(a.department)}</span><span>Suggested priority: ${escapeHTML(a.priority)}</span>`;
}
function submitComplaint(e){
  e.preventDefault();const title=$("issueTitle").value.trim(),description=$("issueDescription").value.trim(),location=$("issueLocation").value.trim();
  if(!title||!description||!location){toast("Please complete all required fields.");return}
  const suggestion=analyzeComplaint(title,description,$("issueCategory").value);
  const db=getDB(),at=new Date().toISOString(),id=makeId();
  const complaint={id,title,description,category:suggestion.category,priority:suggestion.priority,status:"Submitted",department:suggestion.department,location,reporter:$("contactName").value.trim()||currentUser.name,reporterUser:"citizen",createdAt:at,photo:pendingPhoto,feedback:"",updates:[{status:"Submitted",note:"Complaint received. AI-style suggestions added for administrator review.",at}]};
  db.complaints.unshift(complaint);db.activity.unshift({text:`${id} submitted`,at});saveDB(db);toast("Complaint submitted. Reference: "+id);navigate("my-reports");
}
function renderCitizenReports(){
  const items=complaintsForRole().sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
  $("pageContent").innerHTML=`<div class="welcome-row"><div><h3>My complaints</h3><p>Track your reports and see the latest updates.</p></div><button class="btn primary" id="newReportBtn">＋ New complaint</button></div>
  <div class="toolbar"><input id="searchInput" placeholder="Search reference, title or location..." value="${escapeHTML(searchText)}"><select id="statusFilter"><option value="all">All statuses</option>${["Submitted","Assigned","In Progress","Resolved"].map(s=>`<option ${statusFilter===s?"selected":""}>${s}</option>`).join("")}</select></div>
  <section class="table-card"><div class="table-scroll"><table><thead><tr><th>Reference</th><th>Issue</th><th>Department</th><th>Priority</th><th>Status</th><th>Submitted</th><th>Action</th></tr></thead><tbody id="reportRows">${tableRows(filterItems(items),false)}</tbody></table></div></section>`;
  $("newReportBtn").addEventListener("click",()=>navigate("new"));wireFilters(items,false);attachViewButtons();
}
function filterItems(items){return items.filter(c=>(statusFilter==="all"||c.status===statusFilter)&&(!searchText||(c.id+" "+c.title+" "+c.location+" "+c.category).toLowerCase().includes(searchText.toLowerCase())))}
function wireFilters(items,showReporter){
  $("searchInput").addEventListener("input",e=>{searchText=e.target.value;$("reportRows").innerHTML=tableRows(filterItems(items),showReporter);attachViewButtons()});
  $("statusFilter").addEventListener("change",e=>{statusFilter=e.target.value;$("reportRows").innerHTML=tableRows(filterItems(items),showReporter);attachViewButtons()});
}
function renderAllReports(){
  const items=getDB().complaints.sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
  $("pageContent").innerHTML=`<div class="welcome-row"><div><h3>Complaint management</h3><p>Review incoming reports, assign teams and monitor progress.</p></div><button class="btn dark" id="printReports">Print / save PDF</button></div>
  ${statsHTML(items)}<div class="toolbar"><input id="searchInput" placeholder="Search complaints..." value="${escapeHTML(searchText)}"><select id="statusFilter"><option value="all">All statuses</option>${["Submitted","Assigned","In Progress","Resolved"].map(s=>`<option ${statusFilter===s?"selected":""}>${s}</option>`).join("")}</select><select id="categoryFilter"><option value="all">All categories</option>${categories.map(c=>`<option ${categoryFilter===c?"selected":""}>${c}</option>`).join("")}</select></div>
  <section class="table-card"><div class="table-scroll"><table><thead><tr><th>Reference</th><th>Issue</th><th>Reported by</th><th>Department</th><th>Priority</th><th>Status</th><th>Submitted</th><th>Action</th></tr></thead><tbody id="reportRows">${tableRows(filterItems(items).filter(c=>categoryFilter==="all"||c.category===categoryFilter),true)}</tbody></table></div></section>`;
  const update=()=>{$("reportRows").innerHTML=tableRows(filterItems(items).filter(c=>categoryFilter==="all"||c.category===categoryFilter),true);attachViewButtons()};
  $("searchInput").addEventListener("input",e=>{searchText=e.target.value;update()});$("statusFilter").addEventListener("change",e=>{statusFilter=e.target.value;update()});$("categoryFilter").addEventListener("change",e=>{categoryFilter=e.target.value;update()});
  $("printReports").addEventListener("click",()=>window.print());attachViewButtons();
}
function renderDepartmentWork(page){
  const all=complaintsForRole();const items=all.filter(c=>page==="completed"?c.status==="Resolved":c.status!=="Resolved");
  $("pageContent").innerHTML=`<div class="welcome-row"><div><h3>${page==="completed"?"Completed work":"Assigned work queue"}</h3><p>Review reports, update progress and record completed actions.</p></div><button class="btn dark" id="printReports">Print / save PDF</button></div>
  ${statsHTML(items)}<section class="table-card"><div class="table-head"><h3>${items.length} work items</h3></div><div class="table-scroll"><table><thead><tr><th>Reference</th><th>Issue</th><th>Department</th><th>Priority</th><th>Status</th><th>Submitted</th><th>Action</th></tr></thead><tbody>${tableRows(items,false)}</tbody></table></div></section>`;
  $("printReports").addEventListener("click",()=>window.print());attachViewButtons();
}
function renderAnalytics(){
  const items=getDB().complaints;const resolved=items.filter(c=>c.status==="Resolved").length;
  const avg=items.length?Math.round(resolved/items.length*100):0;
  const byDept=departments.map(d=>({d,n:items.filter(c=>c.department===d).length})).filter(x=>x.n);
  $("pageContent").innerHTML=`<div class="welcome-row"><div><h3>Service analytics</h3><p>Understand complaint patterns and service performance.</p></div><button class="btn dark" id="printReports">Print / save PDF</button></div>
  ${statsHTML(items)}
  <div class="dashboard-grid"><section class="panel"><div class="panel-head"><div><h3>Complaints by category</h3><p>Number of reports in each issue type</p></div></div><div class="category-list">${categories.map(c=>{const n=items.filter(x=>x.category===c).length;return `<div class="category-row"><span>${c}</span><div class="bar-track"><div class="bar-fill" style="width:${items.length?n/items.length*100:0}%"></div></div><strong>${n}</strong></div>`}).join("")}</div></section>
  <section class="panel"><div class="panel-head"><div><h3>Resolution snapshot</h3><p>Based on current demo records</p></div></div><div class="stat-value">${avg}%</div><p class="muted">Share of recorded complaints marked resolved.</p><div class="bar-track" style="height:12px"><div class="bar-fill" style="width:${avg}%"></div></div><div class="detail-grid" style="margin-top:18px"><div class="detail-item"><small>Assigned teams</small><strong>${byDept.length}</strong></div><div class="detail-item"><small>Citizen feedback</small><strong>${items.filter(c=>c.feedback).length}</strong></div></div></section></div>
  <section class="table-card"><div class="table-head"><h3>Department workload</h3></div><div class="table-scroll"><table><thead><tr><th>Department</th><th>Total</th><th>Open</th><th>Resolved</th></tr></thead><tbody>${departments.map(d=>{const list=items.filter(c=>c.department===d);return list.length?`<tr><td><strong>${d}</strong></td><td>${list.length}</td><td>${list.filter(c=>c.status!=="Resolved").length}</td><td>${list.filter(c=>c.status==="Resolved").length}</td></tr>`:""}).join("")||'<tr><td colspan="4">No department data.</td></tr>'}</tbody></table></div></section>`;
  $("printReports").addEventListener("click",()=>window.print());
}
function renderDepartments(){
  const items=getDB().complaints;
  $("pageContent").innerHTML=`<div class="welcome-row"><div><h3>Department directory</h3><p>Complaint routing overview for city service teams.</p></div></div><div class="stat-grid">${departments.map((d,i)=>`<div class="stat-card"><div class="stat-head">${escapeHTML(d)} <span class="stat-icon">${["⌂","♻","♧","ϟ","≋","♧","⋯"][i]}</span></div><div class="stat-value">${items.filter(c=>c.department===d).length}</div><div class="stat-foot">${items.filter(c=>c.department===d&&c.status!=="Resolved").length} open requests</div></div>`).join("")}</div><div class="notice">Department routing in this front-end prototype is a demonstration. In a live municipal deployment, department accounts and access permissions should be controlled by a secure backend.</div>`;
}
function openComplaint(id){
  const c=getDB().complaints.find(x=>x.id===id);if(!c)return;
  const canManage=currentUser.role==="admin"||currentUser.role==="department";
  const isCitizen=currentUser.role==="citizen";
  const history=(c.updates||[]).map(u=>`<div class="detail-item"><small>${escapeHTML(u.status)} • ${dateLabel(u.at)}</small><strong>${escapeHTML(u.note)}</strong></div>`).join("");
  $("pageContent").innerHTML=`<div class="welcome-row"><div><h3>Complaint details</h3><p>Reference <span class="id-text">${escapeHTML(c.id)}</span></p></div><button class="btn secondary" id="backBtn">← Back</button></div>
  <div class="form-layout"><section class="form-card"><div class="panel-head"><h3>${escapeHTML(c.title)} ${c.escalated?'<span class="escalated-tag">OVERDUE</span>':""}</h3>${statusPill(c.status)}</div><div class="detail-grid">
    <div class="detail-item"><small>Category</small><strong>${escapeHTML(c.category)}</strong></div><div class="detail-item"><small>Priority</small><strong>${priorityPill(c.priority)}</strong></div>
    <div class="detail-item"><small>Department</small><strong>${escapeHTML(c.department)}</strong></div><div class="detail-item"><small>Location</small><strong>${escapeHTML(c.location)}</strong></div>
    <div class="detail-item"><small>Reported by</small><strong>${escapeHTML(c.reporter)}</strong></div><div class="detail-item"><small>Submitted</small><strong>${dateLabel(c.createdAt)}</strong></div>
  </div><h3 style="margin-top:20px">Description</h3><p class="muted" style="margin:8px 0 15px">${escapeHTML(c.description)}</p>${c.photo?`<h3 style="margin-top:16px">Reported photograph</h3><img class="photo-preview" src="${c.photo}" alt="Complaint evidence">`:""}
  ${c.afterPhoto?`<div class="evidence-grid"><div><small>Before repair</small>${c.photo?`<img src="${c.photo}" alt="Before repair">`:"<p class='hint'>No before photo supplied.</p>"}</div><div><small>After repair</small><img src="${c.afterPhoto}" alt="After repair"></div></div>`:""}
  <a class="map-link" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.location)}">↗ View location on Google Maps</a>
  <h3 style="margin-top:22px">Progress history</h3><div class="detail-grid" style="margin-top:12px">${history}</div>
  ${canManage?`<div class="action-row"><button class="btn primary" id="manageBtn">Update complaint</button></div>`:""}
  ${isCitizen&&c.status==="Resolved"?`<div class="ai-box"><h4>How was the resolution?</h4><p>Share feedback about the completed complaint.</p><div class="feedback-row" style="margin-top:12px">${["Helpful","Partly helpful","Not helpful"].map(f=>`<button data-feedback="${f}" class="${c.feedback===f?"selected":""}">${f}</button>`).join("")}</div></div>`:""}
  </section><aside class="side-info"><div class="info-card"><h4>Current status</h4><p>${statusPill(c.status)} &nbsp; ${priorityPill(c.priority)}</p><p>Keep this reference number to follow up on the report.</p></div><div class="info-card"><h4>Service guidance</h4><p>High-priority suggestions are prompts for staff review. If there is immediate danger, contact the appropriate local emergency service directly.</p></div></aside></div>`;
  $("backBtn").addEventListener("click",()=>navigate(currentUser.role==="citizen"?"my-reports":currentUser.role==="admin"?"all-reports":"assigned"));
  $("manageBtn")?.addEventListener("click",()=>openManageModal(c.id));
  document.querySelectorAll("[data-feedback]").forEach(b=>b.addEventListener("click",()=>saveFeedback(c.id,b.dataset.feedback)));
}
function saveFeedback(id,value){const db=getDB(),c=db.complaints.find(x=>x.id===id);if(c){c.feedback=value;saveDB(db);toast("Thank you for your feedback.");openComplaint(id)}}
function openManageModal(id){
  const c=getDB().complaints.find(x=>x.id===id);if(!c)return;
  const wrap=document.createElement("div");wrap.className="modal-backdrop";wrap.id="manageModal";
  wrap.innerHTML=`<div class="modal"><div class="modal-head"><h3>Update ${escapeHTML(c.id)}</h3><button class="close-btn" id="closeModal">✕</button></div>
  <form id="manageForm" class="form-grid"><div class="field"><label for="manageStatus">Complaint status</label><select id="manageStatus">${["Submitted","Assigned","In Progress","Resolved"].map(s=>`<option ${c.status===s?"selected":""}>${s}</option>`).join("")}</select></div>
  <div class="field"><label for="managePriority">Priority</label><select id="managePriority">${["Low","Medium","High"].map(s=>`<option ${c.priority===s?"selected":""}>${s}</option>`).join("")}</select></div>
  <div class="field full"><label for="manageDept">Assign department</label><select id="manageDept" ${currentUser.role==="department"&&currentUser.department?"disabled":""}>${departments.map(d=>`<option ${c.department===d?"selected":""}>${d}</option>`).join("")}</select></div>
  <div class="field full"><label for="manageNote">Update note *</label><textarea id="manageNote" placeholder="Describe the action taken or next step..." required></textarea></div>
  <div class="field full"><label for="repairPhoto">After-repair photograph (optional)</label><input type="file" id="repairPhoto" accept="image/*"><span class="hint">This will be stored in this browser and displayed beside the reported photo.</span><img id="repairPreview" class="photo-preview hidden" alt="After repair preview"></div>
  <div class="field full"><button class="btn primary" type="submit">Save update</button></div></form></div>`;
  document.body.appendChild(wrap);$("closeModal").addEventListener("click",()=>wrap.remove());wrap.addEventListener("click",e=>{if(e.target===wrap)wrap.remove()});
  let afterPhotoData="";
  $("repairPhoto").addEventListener("change",e=>{
    const file=e.target.files[0];if(!file)return;
    if(!file.type.startsWith("image/")||file.size>900000){toast("Choose an image smaller than 900 KB.");e.target.value="";return}
    const reader=new FileReader();reader.onload=()=>{afterPhotoData=reader.result;$("repairPreview").src=afterPhotoData;$("repairPreview").classList.remove("hidden")};reader.readAsDataURL(file);
  });
  $("manageForm").addEventListener("submit",e=>{e.preventDefault();const note=$("manageNote").value.trim();if(!note){toast("Please enter an update note.");return}
    const db=getDB(),item=db.complaints.find(x=>x.id===id);item.status=$("manageStatus").value;item.priority=$("managePriority").value;item.department=$("manageDept").value;
    if(afterPhotoData)item.afterPhoto=afterPhotoData;
    item.escalated=false;
    item.updates.push({status:item.status,note,at:new Date().toISOString(),by:currentUser.name,hasAfterPhoto:!!afterPhotoData});
    db.activity.unshift({text:`${id} updated to ${item.status}`,at:new Date().toISOString()});saveDB(db);wrap.remove();toast("Complaint updated successfully.");updateNotificationCount();openComplaint(id);
  });
}
function login(e){
  e.preventDefault();const role=$("roleSelect").value,name=$("loginName").value.trim().toLowerCase(),pass=$("loginPassword").value;
  const account=accounts[name];
  if(!account||account.password!==pass||account.role!==role){toast("Incorrect demo username, password or portal.");return}
  const user={username:name,name:account.name,role:account.role,department:account.department||null};sessionStorage.setItem(SESSION_KEY,JSON.stringify(user));showApp(user);
}
function logout(){sessionStorage.removeItem(SESSION_KEY);currentUser=null;showLogin();toast("You have signed out.");}
$("loginForm").addEventListener("submit",login);
$("fillDemo").addEventListener("click",()=>{const role=$("roleSelect").value;const map={citizen:["citizen","citizen123"],admin:["admin","admin123"],department:["dept","dept123"]};$("loginName").value=map[role][0];$("loginPassword").value=map[role][1]});
$("logoutBtn").addEventListener("click",logout);
$("menuToggle").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
$("notificationBtn").addEventListener("click",toggleNotifications);
$("languageSelect").addEventListener("change",e=>{currentLanguage=e.target.value;buildNav();applyLanguage();toast("Language preference updated.");});
document.addEventListener("click",e=>{const pop=$("notificationPop");if(pop&&!pop.contains(e.target)&&e.target!==$("notificationBtn"))pop.remove()});
window.addEventListener("resize",()=>{if(activePage==="overview")drawActivity(complaintsForRole())});
seedData();
try{const session=JSON.parse(sessionStorage.getItem(SESSION_KEY));if(session&&accounts[session.username]?.role===session.role)showApp(session);else showLogin()}catch{showLogin()}
