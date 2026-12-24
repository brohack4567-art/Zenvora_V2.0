const navLinks = document.querySelectorAll("[data-view]");
const homeView = document.getElementById("homeView");
const genericView = document.getElementById("genericView");
const aiView = document.getElementById("aiView");
const paymentsView = document.getElementById("paymentsView");
const crumbName = document.getElementById("crumbName");
const titles = {
  home:["Overview","Your learning space","Make your next move count.","⌂"],
  academy:["Academy","Courses, lessons and learning paths","Your next skill starts here.","▤"],
  ai:["Zeno AI","Your personal AI learning companion","Ask better questions. Learn faster. Build confidence.","✦"],
  labs:["Labs","Practice, experiment and build","Turn ideas into real projects.","⌘"],
  play:["Zenvora Play","Challenges, XP and achievements","Make progress feel like play.","✧"],
  connect:["Connect","Community and collaboration","Better things happen together.","◎"],
  plans:["Plans","Choose the Zenvora plan that fits your learning journey","Simple plans for your next step.","◇"],
  payments:["Payment Center","Manage plan payments and verification","Submit your payment reference for review.","₹"],
  profile:["My Profile","Your skills, work and milestones","Your growth, all in one place.","♙"],
  saved:["Saved items","Your personal collection","Keep the good ideas close.","♡"]
};
function showView(view) {
  const item = titles[view] || titles.home;
  const isHome = view === "home";
  const isAI = view === "ai";
  homeView.classList.toggle("hidden", !isHome);
  genericView.classList.toggle("hidden", isHome || isAI || view === "payments");
  aiView.classList.toggle("hidden", !isAI);
  paymentsView.classList.toggle("hidden", view !== "payments");
  crumbName.textContent = item[0];
  document.getElementById("genericTitle").textContent = item[0];
  document.getElementById("genericSub").textContent = item[1];
  document.getElementById("genericHeading").textContent = item[2];
  document.getElementById("genericSymbol").textContent = item[3];
  if (view === "plans") {
    document.getElementById("genericCards").innerHTML = '<article class="panel plan-card"><span class="stat-icon orange">✧</span><div class="eyebrow">GET STARTED</div><h3>Basic</h3><p class="plan-price">₹49 <small>/ month</small></p><p>For beginners starting their learning journey.</p><ul><li>Starter learning experience</li><li>Monthly subscription</li></ul></article><article class="panel plan-card plan-featured"><span class="stat-icon purple">✦</span><div class="eyebrow">MOST POPULAR</div><h3>Pro</h3><p class="plan-price">₹149 <small>/ month</small></p><p>For regular learners and creators.</p><ul><li>Expanded learning experience</li><li>Monthly subscription</li></ul></article><article class="panel plan-card"><span class="stat-icon green">◇</span><div class="eyebrow">FULL EXPERIENCE</div><h3>Premium</h3><p class="plan-price">₹299 <small>/ month</small></p><p>For learners who want the complete experience.</p><ul><li>Full learning experience</li><li>Monthly subscription</li></ul></article>';
  } else {
    document.getElementById("genericCards").innerHTML = '<article class="panel"><span class="stat-icon orange">✧</span><h3>Discover</h3><p>Explore the Academy and choose a skill path.</p></article><article class="panel"><span class="stat-icon purple">⌘</span><h3>Create</h3><p>Build portfolio projects in Labs.</p></article><article class="panel"><span class="stat-icon green">↗</span><h3>Inspire</h3><p>Turn your learning into work worth sharing.</p></article>';
  }
  navLinks.forEach(link => link.classList.toggle("active", link.dataset.view === view));
  const activeView = isAI ? aiView : (isHome ? homeView : (view === "payments" ? paymentsView : genericView));
  activeView.classList.remove("view-enter");
  void activeView.offsetWidth;
  activeView.classList.add("view-enter");
  if (view === "payments" && window.ZENVORA_CURRENT_UID === window.ZENVORA_IS_ADMIN_UID) loadPaymentQueue();
  document.getElementById("sidebar").classList.remove("open");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* Full learning workspace views */
const learnerProgress = {};
function learnerKey(){ return "zenvora-learning-" + (window.ZENVORA_CURRENT_UID || "guest"); }
function readLearning(){ try{return JSON.parse(localStorage.getItem(learnerKey())||'{"done":[],"saved":[]}')}catch{return {done:[],saved:[]}} }
function writeLearning(data){localStorage.setItem(learnerKey(),JSON.stringify(data));}
function safeText(value){return String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));}
function courseDoneCount(course){const p=readLearning();return p.done.filter(x=>x.startsWith(course.id+":")).length;}
function courseCard(course){const done=courseDoneCount(course),total=course.modules.reduce((n,m)=>n+m[1].length,0),saved=readLearning().saved||[],isSaved=saved.includes("course:"+course.id);return '<article class="learning-card"><div class="learning-card-top"><span class="learning-icon '+course.color+'">'+course.icon+'</span><button class="filter-chip" data-save="'+course.id+'">'+(isSaved?"♥ Saved":"♡ Save")+'</button></div><div class="eyebrow">'+course.category+' · '+course.duration+'</div><h3>'+course.title+'</h3><p>'+course.description+'</p><div class="learning-progress"><i style="width:'+Math.round(done/total*100)+'%"></i></div><small>'+done+'/'+total+' lessons completed</small><button class="primary-btn" data-course="'+course.id+'">Open course ↗</button></article>';}
function bindCourseCards(){genericView.querySelectorAll("[data-course]").forEach(b=>b.onclick=()=>openCourse(b.dataset.course));genericView.querySelectorAll("[data-save]").forEach(b=>b.onclick=()=>{const p=readLearning();p.saved=p.saved||[];const k="course:"+b.dataset.save;p.saved=p.saved.includes(k)?p.saved.filter(x=>x!==k):[...p.saved,k];writeLearning(p);b.textContent=p.saved.includes(k)?"♥ Saved":"♡ Save";});}
function renderAcademy(){
 const courses=window.ZENVORA_COURSES||[];
 const categories=["All","Technology","Creative","Career Skills"];
 genericView.innerHTML='<div class="welcome-row"><div><div class="eyebrow">ZENVORA LEARNING LIBRARY</div><h1>Explore the <em>Academy.</em></h1><p class="subheading">Six guided paths. Practical lessons. Projects you can show.</p></div><span class="learning-chip">6 LEARNING PATHS</span></div><div class="learning-toolbar">'+categories.map(c=>'<button class="filter-chip" data-category="'+c+'">'+c+'</button>').join("")+'</div><div class="learning-grid" id="courseGrid">'+courses.map(courseCard).join("")+'</div><section class="panel resource-panel"><div class="eyebrow">WATCH & LEARN</div><h3>Video learning library</h3><div class="video-library-grid">'+(window.ZENVORA_VIDEOS||[]).map(v=>'<article class="video-library-card"><div class="video-embed-wrap"><iframe src="https://www.youtube-nocookie.com/embed/'+encodeURIComponent(v.id)+'" title="'+safeText(v.title)+'" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div><b>'+safeText(v.title)+'</b><small>'+safeText(v.course)+' · '+safeText(v.source)+'</small></article>').join("")+'</div></section><section class="panel resource-panel"><div class="eyebrow">WATCH & LEARN</div><h3>Video learning library</h3><div class="video-library-grid">'+(window.ZENVORA_VIDEOS||[]).map(v=>'<article class="video-library-card"><div class="video-embed-wrap"><iframe src="https://www.youtube-nocookie.com/embed/'+encodeURIComponent(v.id)+'" title="'+safeText(v.title)+'" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div><b>'+safeText(v.title)+'</b><small>'+safeText(v.course)+' · '+safeText(v.source)+'</small></article>').join("")+'</div></section><section class="panel resource-panel"><div class="eyebrow">KEEP LEARNING</div><h3>Trusted learning resources</h3><div class="resource-grid">'+window.ZENVORA_RESOURCES.map(r=>'<a class="resource-link" href="'+r[2]+'" target="_blank" rel="noopener"><b>'+r[0]+' ↗</b><small>'+r[1]+'</small></a>').join("")+'</div></section><footer>© 2026 ZENVORA V 2.0 <span>Learn by doing.</span></footer>';
 bindCourseCards();
 bindCourseCards();genericView.querySelectorAll("[data-category]").forEach(b=>b.addEventListener("click",()=>{genericView.querySelectorAll("[data-category]").forEach(x=>x.classList.toggle("selected",x===b));document.getElementById("courseGrid").innerHTML=courses.filter(c=>b.dataset.category==="All"||c.category===b.dataset.category).map(courseCard).join("");bindCourseCards();}));
 genericView.querySelector('[data-category="All"]').classList.add("selected");
}
function openCourse(id){
 const c=window.ZENVORA_COURSES.find(x=>x.id===id);if(!c)return;
 const p=readLearning(),total=c.modules.reduce((n,m)=>n+m[1].length,0),done=courseDoneCount(c);
 genericView.innerHTML='<button class="back-link" id="backAcademy">← All courses</button><div class="welcome-row"><div><div class="eyebrow">'+c.category+' · '+c.level+' · '+c.duration+'</div><h1>'+c.title+'</h1><p class="subheading">'+c.description+'</p></div><span class="learning-icon '+c.color+'">'+c.icon+'</span></div><section class="panel course-overview"><div class="eyebrow">CAPSTONE PROJECT</div><h3>'+c.project+'</h3><div class="learning-progress"><i style="width:'+Math.round(done/total*100)+'%"></i></div><small>'+done+' of '+total+' lessons complete</small></section>'+(c.software?'<section class="panel course-overview"><div class="eyebrow">EDITING SOFTWARE TRACK</div><h3>Choose your editing workspace</h3><b>Desktop / PC</b><p>'+c.software.desktop.join(' · ')+'</p><b>Mobile / Phone</b><p>'+c.software.mobile.join(' · ')+'</p></section>':'')+'<div class="module-list">'+c.modules.map((m,i)=>'<section class="panel module-card"><div class="module-head"><span class="module-number">0'+(i+1)+'</span><div><div class="eyebrow">MODULE '+(i+1)+'</div><h3>'+m[0]+'</h3></div></div>'+m[1].map((lesson,j)=>{const key=c.id+':'+i+':'+j,checked=p.done.includes(key);return '<div class="lesson-row"><span class="lesson-state">'+(checked?'✓':'○')+'</span><div><b>'+lesson+'</b><small>Lesson '+(j+1)+' · 10–20 min</small></div><button class="outline-btn" data-lesson="'+i+':'+j+'">'+(checked?'Review lesson':'Study lesson')+' ↗</button></div>';}).join("")+'</section>').join("")+'</div>';
 document.getElementById("backAcademy").onclick=renderAcademy;
 genericView.querySelectorAll("[data-lesson]").forEach(b=>b.onclick=()=>openLesson(c,iParse(b.dataset.lesson),b));
}
function iParse(v){return v.split(":").map(Number);}
function openLesson(c,ij,button){
 const [mi,li]=ij,lesson=c.modules[mi][1][li],key=c.id+":"+mi+":"+li,p=readLearning(),done=p.done.includes(key);
 const text=window.ZENVORA_LESSON_TEXT[lesson]||("In this lesson, focus on "+lesson.toLowerCase()+". Write down the key ideas, try a small example, and explain what you learned in your own words.");
 const previous='<button class="back-link" id="backCourse">← Back to '+safeText(c.title)+'</button>';
 genericView.innerHTML=previous+'<div class="welcome-row"><div><div class="eyebrow">MODULE '+(mi+1)+' · LESSON '+(li+1)+'</div><h1>'+safeText(lesson)+'</h1><p class="subheading">'+safeText(c.title)+'</p></div></div><article class="panel lesson-content"><div class="eyebrow">LEARN THE CONCEPT</div><p>'+safeText(text)+'</p><div class="lesson-callout"><b>Put it into practice</b><p>Write a short explanation in your own words, then complete one small example or experiment related to this topic.</p></div><div class="lesson-actions"><button class="primary-btn" id="completeLesson">'+(done?'Completed ✓':'Mark lesson complete ✓')+'</button><a class="outline-btn" href="https://www.youtube.com/results?search_query='+encodeURIComponent(c.title+" "+lesson+" beginner tutorial")+'" target="_blank" rel="noopener">Find video lessons ↗</a></div></article>';
 document.getElementById("backCourse").onclick=()=>openCourse(c.id);
 document.getElementById("completeLesson").onclick=()=>{const state=readLearning();if(!state.done.includes(key))state.done.push(key);writeLearning(state);openCourse(c.id);};
}
function renderLabs(){
 const p=readLearning(),items=window.ZENVORA_LABS||[];
 genericView.innerHTML='<div class="welcome-row"><div><div class="eyebrow">BUILD · TEST · SHARE</div><h1>Welcome to <em>Labs.</em></h1><p class="subheading">Real briefs, guided steps and portfolio-ready outcomes. Choose a project and start building.</p></div><span class="learning-chip">'+items.length+' PROJECTS</span></div><div class="learning-grid">'+items.map((x,i)=>{const done=(p.saved||[]).includes("lab:"+i);return '<article class="learning-card lab-card"><div class="eyebrow">PROJECT '+String(i+1).padStart(2,"0")+' · '+x[1]+'</div><h3>'+safeText(x[0])+'</h3><p>'+safeText(x[2])+'</p><div class="lesson-callout"><b>Build checklist</b><ul><li>Define the goal and audience</li><li>Create a first working version</li><li>Test, improve and document</li><li>Save screenshots or a demo</li></ul></div><div class="challenge-foot"><span class="lab-status">'+(done?"Completed":"In progress")+'</span><button class="primary-btn" data-lab="'+i+'">'+(done?"Completed ✓":"Mark project complete")+'</button></div></article>';}).join("")+'</div><section class="panel resource-panel"><h3>From idea to portfolio</h3><div class="step-grid"><div><b>01 · Define</b><p>Write the problem and success criteria.</p></div><div><b>02 · Build</b><p>Create the smallest version that works.</p></div><div><b>03 · Test</b><p>Try real use cases and fix issues.</p></div><div><b>04 · Showcase</b><p>Publish a demo and explain what you learned.</p></div></div></section>';
 genericView.querySelectorAll("[data-lab]").forEach(b=>b.onclick=()=>{const p=readLearning();p.saved=p.saved||[];const key="lab:"+b.dataset.lab;if(!p.saved.includes(key))p.saved.push(key);writeLearning(p);renderLabs();});
}
function renderPlay(){
 genericView.innerHTML='<div class="welcome-row"><div><div class="eyebrow">PRACTICE MAKES PROGRESS</div><h1>Play. Practice. <em>Progress.</em></h1><p class="subheading">Complete challenges and earn XP in your personal learning tracker.</p></div></div><div class="learning-grid">'+window.ZENVORA_CHALLENGES.map((x,i)=>'<article class="learning-card"><div class="eyebrow">'+x[2]+' CHALLENGE</div><h3>'+x[0]+'</h3><p>'+x[1]+'</p><div class="challenge-foot"><b>+'+x[3]+' XP</b><button class="outline-btn" data-challenge="'+i+'">Mark complete</button></div></article>').join("")+'</div><section class="panel resource-panel"><div class="eyebrow">YOUR XP</div><h2>'+readLearning().done.length*20+' XP</h2><p>Lesson completions are worth 20 XP each. Challenge rewards are tracked locally in this browser.</p></section>';
 genericView.querySelectorAll("[data-challenge]").forEach(b=>b.onclick=()=>{const p=readLearning();p.saved=p.saved||[];const k="challenge:"+b.dataset.challenge;if(!p.saved.includes(k))p.saved.push(k);writeLearning(p);b.textContent="Completed ✓";b.disabled=true;});
}
function renderConnect(){
 genericView.innerHTML='<div class="welcome-row"><div><div class="eyebrow">LEARN BETTER TOGETHER</div><h1>Make meaningful <em>connections.</em></h1><p class="subheading">A thoughtful community starts with sharing work, asking good questions and helping others.</p></div></div><div class="learning-grid"><article class="learning-card"><span class="learning-icon blue">◎</span><h3>Share your progress</h3><p>Post a project summary, what you tried, what failed and what you learned. Avoid sharing private information.</p></article><article class="learning-card"><span class="learning-icon purple">?</span><h3>Ask useful questions</h3><p>Include context, what you expected, what happened and the steps you already tried.</p></article><article class="learning-card"><span class="learning-icon green">✦</span><h3>Give constructive feedback</h3><p>Be specific, respectful and practical. Suggest one improvement at a time.</p></article></div><section class="panel resource-panel"><div class="eyebrow">COMMUNITY SPACE</div><h3>Community features are being prepared</h3><p>Member profiles and moderation need a real community backend before public posting is enabled. For now, use Zeno AI and Labs to prepare your work.</p><a class="primary-btn" href="#labs" data-view="labs">Explore project labs ↗</a></section>';
}
function renderProfile(){
 const p=readLearning(),done=p.done||[],completedCourses=(window.ZENVORA_COURSES||[]).filter(c=>c.modules.every((m,i)=>m[1].every((_,j)=>done.includes(c.id+":"+i+":"+j)))).length;
 genericView.innerHTML='<div class="welcome-row"><div><div class="eyebrow">YOUR PERSONAL WORKSPACE</div><h1>My <em>Profile.</em></h1><p class="subheading">A snapshot of the skills you are building.</p></div></div><div class="stats-grid"><article class="stat-card"><strong>'+done.length+'</strong><p>Lessons completed</p></article><article class="stat-card"><strong>'+completedCourses+'</strong><p>Courses completed</p></article><article class="stat-card"><strong>'+(done.length*20)+'</strong><p>Learning XP</p></article><article class="stat-card"><strong>'+(p.saved||[]).filter(x=>x.startsWith("challenge:")).length+'</strong><p>Challenges completed</p></article></div><section class="panel resource-panel"><h3>Learning paths</h3>'+window.ZENVORA_COURSES.map(c=>'<div class="profile-course"><b>'+c.title+'</b><span>'+courseDoneCount(c)+' / '+c.modules.reduce((n,m)=>n+m[1].length,0)+' lessons</span></div>').join("")+'</section><section class="panel resource-panel"><h3>Learning tip</h3><p>Choose one course, study in short focused sessions and finish its project. Consistency matters more than rushing through every track.</p></section>';
}
function renderSaved(){
 const p=readLearning(),saved=p.saved||[];
 genericView.innerHTML='<div class="welcome-row"><div><div class="eyebrow">YOUR PERSONAL COLLECTION</div><h1>Saved <em>items.</em></h1><p class="subheading">Keep useful courses and learning ideas close.</p></div></div><div class="learning-grid">'+window.ZENVORA_COURSES.filter(c=>saved.includes("course:"+c.id)).map(courseCard).join("")+'</div><section class="panel resource-panel"><h3>Save a course</h3><p>Open Academy and add courses to your personal saved list.</p><a class="primary-btn" href="#academy" data-view="academy">Browse Academy ↗</a></section>';
}
function renderGeneric(view){
 if(view==="academy")return renderAcademy();if(view==="labs")return renderLabs();if(view==="play")return renderPlay();if(view==="connect")return renderConnect();if(view==="profile")return renderProfile();if(view==="saved")return renderSaved();
 if(view==="plans"){genericView.innerHTML='<div class="welcome-row"><div><div class="eyebrow">MEMBERSHIP</div><h1>Choose your <em>plan.</em></h1><p class="subheading">Select the learning membership that fits your goals.</p></div></div><div class="learning-grid"><article class="learning-card"><div class="eyebrow">GET STARTED</div><h3>Basic</h3><h2>₹49 <small>/ month</small></h2><p>For learners beginning their journey.</p><ul><li>Access to starter courses</li><li>Learning progress tracker</li><li>Zeno AI access subject to usage limits</li></ul><a class="primary-btn" href="#payments" data-view="payments">Choose Basic ↗</a></article><article class="learning-card featured"><div class="eyebrow">MOST POPULAR</div><h3>Pro</h3><h2>₹149 <small>/ month</small></h2><p>For regular learners and creators.</p><ul><li>All learning paths</li><li>Project labs and challenges</li><li>Expanded AI usage</li></ul><a class="primary-btn" href="#payments" data-view="payments">Choose Pro ↗</a></article><article class="learning-card"><div class="eyebrow">FULL EXPERIENCE</div><h3>Premium</h3><h2>₹299 <small>/ month</small></h2><p>For ambitious learners building consistently.</p><ul><li>All Pro features</li><li>Priority learning resources</li><li>Advanced project pathways</li></ul><a class="primary-btn" href="#payments" data-view="payments">Choose Premium ↗</a></article></div>';return;}
 genericView.innerHTML='<div class="welcome-row"><div><div class="eyebrow">ZENVORA ECOSYSTEM</div><h1>'+safeText(titles[view]?.[0]||"Workspace")+'</h1><p class="subheading">'+safeText(titles[view]?.[1]||"Your learning space.")+'</p></div></div>';
}
genericView.addEventListener("click",event=>{const link=event.target.closest("[data-view]");if(!link)return;event.preventDefault();const view=link.dataset.view;history.replaceState(null,"","#"+view);showView(view);});
const originalShowView = showView;
showView = function(view){
 const item=titles[view]||titles.home,isHome=view==="home",isAI=view==="ai",isPayments=view==="payments";
 homeView.classList.toggle("hidden",!isHome);aiView.classList.toggle("hidden",!isAI);paymentsView.classList.toggle("hidden",!isPayments);genericView.classList.toggle("hidden",isHome||isAI||isPayments);
 crumbName.textContent=item[0];
 if(!isHome&&!isAI&&!isPayments)renderGeneric(view);
 navLinks.forEach(link=>link.classList.toggle("active",link.dataset.view===view));
 const active=isAI?aiView:(isHome?homeView:(isPayments?paymentsView:genericView));active.classList.remove("view-enter");void active.offsetWidth;active.classList.add("view-enter");
 if(isPayments&&window.ZENVORA_CURRENT_UID===window.ZENVORA_IS_ADMIN_UID)loadPaymentQueue();
 document.getElementById("sidebar").classList.remove("open");window.scrollTo({top:0,behavior:"smooth"});
};

navLinks.forEach(link => link.addEventListener("click", event => {
  event.preventDefault();
  closeMobileNavigation();
  const view = link.dataset.view;
  history.replaceState(null, "", "#" + view);
  showView(view);
}));
const menuBtn = document.getElementById("menuBtn");
const sidebar = document.getElementById("sidebar");
const sidebarClose = document.getElementById("sidebarClose");
function closeMobileNavigation(){ sidebar.classList.remove("open"); menuBtn.setAttribute("aria-expanded","false"); menuBtn.setAttribute("aria-label","Open menu"); }
sidebarClose.addEventListener("click", closeMobileNavigation);
menuBtn.setAttribute("aria-expanded", "false");
menuBtn.addEventListener("click", () => {
  const open = sidebar.classList.toggle("open");
  menuBtn.setAttribute("aria-expanded", String(open));
  menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
});

document.getElementById("videoDetails").addEventListener("click", () => showView("academy"));
document.getElementById("todayDate").textContent = new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const chatMessages = document.getElementById("chatMessages");
const sendBtn = document.getElementById("sendBtn");
let previousInteractionId = null;
let isSending = false;
let activeUserKey = null;
let personalMemory = "";

function resetZenoSession() {
  previousInteractionId = null;
  personalMemory = "";
  isSending = false;
  chatMessages.replaceChildren();
  addMessage("assistant", "Hi! I'm Zeno. What would you like to learn today?");
  chatInput.value = "";
  chatInput.disabled = false;
  sendBtn.disabled = false;
  sendBtn.textContent = "➤";
}
window.ZENVORA_RESET_SESSION = resetZenoSession;

function compactMemory(value, maxChars = 1800) {
  const lines = String(value || "")
    .replace(/\r/g, "")
    .split(/[\n;]+/)
    .map(line => line.replace(/^[-•\s]+/, "").replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const unique = [];
  const seen = new Set();
  for (const line of lines) {
    const key = line.toLowerCase();
    if (!seen.has(key)) { seen.add(key); unique.push(line); }
  }
  let result = "";
  // Prefer recent notes while keeping a small prompt-memory budget.
  for (const line of unique.reverse()) {
    const next = result ? result + "\n" + line : line;
    if (next.length > maxChars) continue;
    result = next;
  }
  return result;
}
function addMessage(role, text) {
  const row = document.createElement("div");
  row.className = "chat-message " + role;
  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = role === "assistant" ? "Z" : "G";
  const bubble = document.createElement("div");
  bubble.className = "message-bubble";
  const paragraph = document.createElement("p");
  paragraph.textContent = String(text || "");
  bubble.appendChild(paragraph);
  row.append(avatar, bubble);
  chatMessages.appendChild(row);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return row;
}
function setBusy(busy) {
  isSending = busy;
  sendBtn.disabled = busy;
  sendBtn.textContent = busy ? "…" : "➤";
  chatInput.disabled = busy;
}
async function loadZenoAccount() {
  const store = window.ZENVORA_CHAT_STORE;
  if (!store) return;
  try {
    const data = await store.load();
    chatMessages.replaceChildren();
    if (data.messages.length) {
      data.messages.forEach(item => addMessage(item.role === "user" ? "user" : "assistant", item.text));
    } else {
      addMessage("assistant", "Hi! I'm Zeno. What would you like to learn today?");
    }
    previousInteractionId = data.interactionId || null;
    personalMemory = data.memory || "";
  } catch (error) {
    console.error("Zeno account data could not be loaded:", error);
    const code = error && error.code ? String(error.code) : "unknown";
    const detail = error && error.message ? String(error.message).slice(0, 240) : "Unknown Firebase error";
    addMessage("assistant", "Saved chat load failed (" + code + "): " + detail);
  }
}
window.addEventListener("zenvora-user-ready", event => {
  const nextKey = event.detail && event.detail.uid;
  if (!nextKey || nextKey === activeUserKey) return;
  activeUserKey = nextKey;
  resetZenoSession();
  loadZenoAccount();
});
window.addEventListener("zenvora-user-signed-out", () => {
  const roleBadge = document.getElementById("roleBadge");
  if (roleBadge) roleBadge.classList.add("hidden");
  activeUserKey = null;
  resetZenoSession();
});

async function sendToZeno(message) {
  const clean = String(message || "").trim();
  if (!clean || isSending) return;
  const store = window.ZENVORA_CHAT_STORE;
  if (!store) {
    addMessage("assistant", "Your account workspace is not ready. Please sign in again.");
    return;
  }

  setBusy(true);
  chatInput.value = "";
  addMessage("user", clean);

  const isRememberCommand = /^(remember:|याद रखना:|याद रखो:)/i.test(clean);
  if (isRememberCommand) {
    const note = clean.replace(/^(remember:|याद रखना:|याद रखो:)\s*/i, "").trim();
    if (!note) {
      setBusy(false);
      return;
    }
    try {
      personalMemory = compactMemory([personalMemory, note].filter(Boolean).join("\n"));
      await store.saveMemory(personalMemory);
      addMessage("assistant", "Got it — I'll keep that in mind for your Zenvora learning experience.");
      await store.saveMessage("user", clean);
      await store.saveMessage("assistant", "Got it — I'll keep that in mind for your Zenvora learning experience.");
    } catch (error) {
      console.warn("Could not save learner memory:", error);
      addMessage("assistant", "I couldn't save that memory. Please try again.");
    } finally {
      setBusy(false);
      chatInput.focus();
    }
    return;
  }

  const pending = document.createElement("div");
  pending.className = "chat-message assistant thinking-message";
  const thinkingAvatar = document.createElement("div");
  thinkingAvatar.className = "message-avatar";
  thinkingAvatar.textContent = "Z";
  const thinkingBubble = document.createElement("div");
  thinkingBubble.className = "message-bubble";
  const thinkingLabel = document.createElement("p");
  thinkingLabel.className = "thinking-label";
  thinkingLabel.textContent = "Zeno is thinking";
  const typingDots = document.createElement("div");
  typingDots.className = "typing-dots";
  typingDots.setAttribute("role", "status");
  typingDots.setAttribute("aria-label", "Zeno is generating a response");
  for (let i = 0; i < 3; i++) typingDots.appendChild(document.createElement("span"));
  thinkingBubble.append(thinkingLabel, typingDots);
  pending.append(thinkingAvatar, thinkingBubble);
  chatMessages.appendChild(pending);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  try {
    const idToken = await window.ZENVORA_GET_ID_TOKEN?.();
    if (!idToken) throw new Error("Your sign-in session expired. Please sign in again.");

    const historyWrite = store.saveMessage("user", clean).catch(error => {
      console.warn("Could not save the user message:", error);
    });
    const response = await fetch((window.ZENVORA_API_BASE || "") + "/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + idToken
      },
      body: JSON.stringify({
        message: clean,
        previousInteractionId,
        memory: previousInteractionId ? "" : personalMemory
      })
    });
    const data = await response.json().catch(() => ({}));
    pending.remove();
    if (!response.ok) throw new Error(data.error || "Zeno could not respond. Please try again.");

    previousInteractionId = data.interactionId || previousInteractionId;
    const reply = data.reply || "I couldn't create a response. Please try again.";
    addMessage("assistant", reply);

    Promise.all([
      historyWrite,
      store.saveMessage("assistant", reply),
      store.saveSession(previousInteractionId)
    ]).catch(error => console.warn("Could not persist the latest Zeno turn:", error));

    if (data.memory && data.memory !== personalMemory) {
      personalMemory = compactMemory(data.memory, 1800);
      store.saveMemory(personalMemory).catch(error => console.warn("Could not save Zeno memory:", error));
    }
  } catch (error) {
    pending.remove();
    addMessage("assistant", error.message || "Connection error. Please check your deployment.");
  } finally {
    setBusy(false);
    chatInput.focus();
  }
}

// Zeno large-video upload: browser sends video directly to Upstash Blob.
const videoForm = document.getElementById("videoAnalysisForm");
const videoFileInput = document.getElementById("videoAnalysisFile");
const videoPreview = document.getElementById("videoAnalysisPreview");
const videoPreviewWrap = document.getElementById("videoPreviewWrap");
const videoFileName = document.getElementById("videoFileName");
const videoStatus = document.getElementById("videoAnalysisStatus");
const videoResult = document.getElementById("videoAnalysisResult");
const videoProgressWrap = document.getElementById("videoUploadProgressWrap");
const videoProgress = document.getElementById("videoUploadProgress");
const videoProgressLabel = document.getElementById("videoUploadProgressLabel");
const videoPauseBtn = document.getElementById("videoPauseBtn");
const videoResumeBtn = document.getElementById("videoResumeBtn");
const videoCancelBtn = document.getElementById("videoCancelBtn");
const videoDeleteBtn = document.getElementById("videoDeleteBtn");
const MAX_VIDEO_BYTES = 1_000_000_000;
let videoPreviewUrl = null;
let videoUploadTask = null;
let uploadedVideoPath = null;
let uploadedVideoUrl = null;

videoFileInput?.addEventListener("change", () => {
  const file = videoFileInput.files?.[0];
  videoResult.classList.add("hidden");
  if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
  videoPreviewUrl = null;
  uploadedVideoPath = null;
  uploadedVideoUrl = null;
  videoDeleteBtn?.classList.add("hidden");
  if (!file) { videoPreviewWrap.classList.add("hidden"); return; }
  if (file.size > MAX_VIDEO_BYTES) {
    videoStatus.textContent = "Video is larger than the 1 GB limit.";
    videoFileInput.value = "";
    videoPreviewWrap.classList.add("hidden");
    return;
  }
  if (!["video/mp4","video/quicktime","video/webm"].includes(file.type)) {
    videoStatus.textContent = "Unsupported format. Choose MP4, MOV or WebM.";
    videoFileInput.value = "";
    videoPreviewWrap.classList.add("hidden");
    return;
  }
  videoPreviewUrl = URL.createObjectURL(file);
  videoPreview.src = videoPreviewUrl;
  videoFileName.textContent = file.name + " · " + (file.size / 1024 / 1024).toFixed(1) + " MB";
  videoPreviewWrap.classList.remove("hidden");
  videoStatus.textContent = "Ready. Upload goes directly from your browser to Upstash Blob; Vercel does not receive the video bytes.";
});

function renderVideoUploadState(snapshot) {
  if (!snapshot) return;
  const percent = Math.max(0, Math.min(100, Number(snapshot.percent || 0)));
  if (videoProgress) videoProgress.value = percent;
  if (videoProgressLabel) videoProgressLabel.textContent = snapshot.status === "finishing" ? "Finalizing upload…" : percent.toFixed(0) + "% uploaded";
  videoPauseBtn?.classList.toggle("hidden", !snapshot.canPause || snapshot.status !== "uploading");
  videoResumeBtn?.classList.toggle("hidden", snapshot.status !== "paused");
  videoCancelBtn?.classList.toggle("hidden", !snapshot.pending);
  if (snapshot.stalled) videoStatus.textContent = "Connection is slow. Zeno is retrying the unfinished upload parts…";
  else if (snapshot.status === "uploading") videoStatus.textContent = "Uploading securely to Upstash Blob…";
  else if (snapshot.status === "finishing") videoStatus.textContent = "Upload received. Finalizing…";
}
videoPauseBtn?.addEventListener("click", () => videoUploadTask?.pause());
videoResumeBtn?.addEventListener("click", () => videoUploadTask?.resume());
videoCancelBtn?.addEventListener("click", () => videoUploadTask?.cancel());

videoDeleteBtn?.addEventListener("click", async () => {
  if (!uploadedVideoPath) return;
  videoDeleteBtn.disabled = true;
  try {
    const idToken = await window.ZENVORA_GET_ID_TOKEN?.();
    const response = await fetch((window.ZENVORA_API_BASE || "") + "/api/video-delete", {
      method: "POST",
      headers: {"Content-Type":"application/json","Authorization":"Bearer "+idToken},
      body: JSON.stringify({path:uploadedVideoPath})
    });
    const data = await response.json().catch(()=>({}));
    if (!response.ok) throw new Error(data.error || "Could not delete the uploaded video.");
    uploadedVideoPath = null;
    uploadedVideoUrl = null;
    videoDeleteBtn.classList.add("hidden");
    videoStatus.textContent = "Your uploaded video has been deleted from Upstash Blob.";
  } catch (error) {
    videoStatus.textContent = error.message || "Delete failed. Try again.";
  } finally { videoDeleteBtn.disabled = false; }
});

videoForm?.addEventListener("submit", async event => {
  event.preventDefault();
  const file = videoFileInput.files?.[0];
  if (!file) { videoStatus.textContent = "Choose a video first."; return; }
  if (file.size > MAX_VIDEO_BYTES) { videoStatus.textContent = "Video must be 1 GB or smaller."; return; }
  const btn = document.getElementById("analyzeVideoBtn");
  btn.disabled = true;
  videoPauseBtn?.classList.add("hidden");
  videoResumeBtn?.classList.add("hidden");
  videoCancelBtn?.classList.add("hidden");
  videoDeleteBtn?.classList.add("hidden");
  if (videoProgress) { videoProgress.value = 0; videoProgressWrap?.classList.remove("hidden"); }
  videoResult.classList.add("hidden");
  try {
    const idToken = await window.ZENVORA_GET_ID_TOKEN?.();
    if (!idToken) throw new Error("Your sign-in session expired. Please sign in again.");
    videoStatus.textContent = "Preparing direct, resumable upload…";
    const { upload } = await import("https://esm.sh/@upstash/blob@latest/browser");
    videoUploadTask = upload(file, {
      route: "/api/video-upload?route=video",
      headers: async () => ({ Authorization: "Bearer " + (await window.ZENVORA_GET_ID_TOKEN?.()) })
    });
    const unsubscribe = videoUploadTask.subscribe(() => renderVideoUploadState(videoUploadTask.snapshot()));
    const blob = await videoUploadTask.done;
    unsubscribe();
    uploadedVideoPath = blob.path;
    uploadedVideoUrl = blob.url || null;
    videoDeleteBtn?.classList.remove("hidden");
    videoStatus.textContent = "Upload complete. The video is stored in your Upstash bucket. AI review processing is a separate step and is not yet connected to this large-file upload.";
    videoProgressLabel.textContent = "100% uploaded";
    videoProgress.value = 100;
    videoResult.innerHTML = '<div class="analysis-result-head"><div><div class="eyebrow">VIDEO UPLOADED</div><h3>Ready for the next analysis step</h3></div><div class="analysis-score"><strong>✓</strong></div></div><p class="analysis-report">Your video reached Upstash Blob successfully. Use “Delete uploaded video” when you no longer need this temporary upload.</p>';
    videoResult.classList.remove("hidden");
    videoResult.scrollIntoView({behavior:"smooth",block:"start"});
  } catch (error) {
    videoStatus.textContent = error.message || "Upload failed. Please try again.";
  } finally {
    btn.disabled = false;
    btn.textContent = "Upload video ↗";
    videoUploadTask = null;
  }
});

chatForm.addEventListener("submit", event => {
  event.preventDefault();
  sendToZeno(chatInput.value);
});
document.querySelectorAll("[data-prompt]").forEach(button => {
  button.addEventListener("click", () => sendToZeno(button.dataset.prompt));
});
chatInput.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    chatForm.requestSubmit();
  }
});
const initial = location.hash.replace("#", "") || "home";
showView(titles[initial] ? initial : "home");



/* Zenvora UPI QR: dynamic payment intent for the selected membership plan */
const ZENVORA_UPI_ID = "8058099786@ibl";
const ZENVORA_UPI_NAME = "Jio Payments Bank";
function renderZenvoraUpiQr() {
  const target = document.getElementById("zenvoraUpiQr");
  if (!target) return;
  const amount = selectedPaymentPlan ? "&am=" + selectedPaymentPlan.amount.toFixed(2) : "";
  const note = selectedPaymentPlan ? "&tn=" + encodeURIComponent("Zenvora " + selectedPaymentPlan.plan + " membership") : "&tn=Zenvora membership";
  const upiLink = "upi://pay?pa=" + encodeURIComponent(ZENVORA_UPI_ID) + "&pn=" + encodeURIComponent("Zenvora") + amount + note + "&cu=INR";
  target.replaceChildren();
  if (typeof QRCode === "undefined") {
    target.textContent = "QR library could not load. Please copy the UPI ID below.";
    return;
  }
  new QRCode(target, { text: upiLink, width: 300, height: 300, colorDark: "#17131d", colorLight: "#ffffff", correctLevel: QRCode.CorrectLevel.H });
}
function getUpiQrCanvas() {
  const holder = document.getElementById("zenvoraUpiQr");
  if (!holder) return null;
  const canvas = holder.querySelector("canvas");
  if (canvas) return canvas;
  const img = holder.querySelector("img");
  if (!img || !img.complete) return null;
  const out = document.createElement("canvas"); out.width = img.naturalWidth; out.height = img.naturalHeight;
  out.getContext("2d").drawImage(img, 0, 0); return out;
}
document.getElementById("downloadUpiQr")?.addEventListener("click", () => {
  const canvas = getUpiQrCanvas();
  if (!canvas) { document.getElementById("upiQrStatus").textContent = "QR is still loading. Try again in a moment."; return; }
  const link = document.createElement("a"); link.download = "Zenvora-UPI-Payment-QR.png"; link.href = canvas.toDataURL("image/png"); link.click();
});
document.getElementById("shareUpiQr")?.addEventListener("click", async () => {
  const canvas = getUpiQrCanvas();
  if (!canvas) { document.getElementById("upiQrStatus").textContent = "QR is still loading. Try again in a moment."; return; }
  try {
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    const file = new File([blob], "Zenvora-UPI-Payment-QR.png", {type:"image/png"});
    if (navigator.canShare?.({files:[file]})) await navigator.share({title:"Zenvora UPI Payment QR",files:[file]});
    else if (navigator.share) await navigator.share({title:"Zenvora UPI Payment",text:"Pay Zenvora using UPI ID: "+ZENVORA_UPI_ID});
    else { await navigator.clipboard.writeText(ZENVORA_UPI_ID); document.getElementById("upiQrStatus").textContent = "UPI ID copied: "+ZENVORA_UPI_ID; }
  } catch(error) { if(error.name!=="AbortError") document.getElementById("upiQrStatus").textContent="Could not share QR. Use Download QR or copy the UPI ID."; }
});
document.getElementById("copyUpiId")?.addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(ZENVORA_UPI_ID); document.getElementById("upiQrStatus").textContent="UPI ID copied: "+ZENVORA_UPI_ID; }
  catch { document.getElementById("upiQrStatus").textContent="UPI ID: "+ZENVORA_UPI_ID; }
});

/* Payment Center: customer submissions and admin-only manual review */
let selectedPaymentPlan = null;
renderZenvoraUpiQr();
document.querySelectorAll(".payment-select").forEach(button => {
  button.addEventListener("click", () => {
    selectedPaymentPlan = { plan: button.dataset.plan, amount: Number(button.dataset.amount) };
    document.getElementById("paymentPlan").value = selectedPaymentPlan.plan;
    document.getElementById("paymentAmount").value = String(selectedPaymentPlan.amount);
    document.getElementById("paymentChoice").textContent = selectedPaymentPlan.plan + " — ₹" + selectedPaymentPlan.amount + " / month";
    renderZenvoraUpiQr();
    document.getElementById("upiQrStatus").textContent = "QR ready for ₹" + selectedPaymentPlan.amount + ". Verify the payee name in your UPI app before paying.";
    document.getElementById("paymentStatus").textContent = "Tap Pay via UPI, complete payment in your UPI app, then return here to submit.";
    document.getElementById("payViaUpi").textContent = "Pay ₹" + selectedPaymentPlan.amount + " via UPI ↗";
  });
});
document.getElementById("payViaUpi")?.addEventListener("click", () => {
  const status = document.getElementById("paymentStatus");
  if (!selectedPaymentPlan) { status.textContent = "Choose a plan first."; return; }
  const upiLink = "upi://pay?pa=" + encodeURIComponent(ZENVORA_UPI_ID)
    + "&pn=" + encodeURIComponent("Zenvora")
    + "&am=" + encodeURIComponent(selectedPaymentPlan.amount.toFixed(2))
    + "&tn=" + encodeURIComponent("Zenvora " + selectedPaymentPlan.plan + " membership")
    + "&cu=INR";
  status.textContent = "Opening your UPI app… After paying, return to Zenvora and submit the request.";
  window.location.href = upiLink;
});
document.getElementById("paymentForm").addEventListener("submit", async event => {
  event.preventDefault();
  const status = document.getElementById("paymentStatus");
  if (!selectedPaymentPlan) { status.textContent = "Choose a plan first."; return; }
  const submit = event.currentTarget.querySelector("button[type=submit]");
  submit.disabled = true;
  status.textContent = "Submitting securely…";
  try {
    await window.ZENVORA_PAYMENT_STORE.submit(
      selectedPaymentPlan.plan, selectedPaymentPlan.amount,
      document.getElementById("paymentUtr").value,
      document.getElementById("paymentNote").value,
      document.getElementById("paymentPhone").value
    );
    status.textContent = "Submitted. Your payment is pending admin verification; your plan is not active yet.";
    document.getElementById("paymentForm").reset();
    selectedPaymentPlan = null;
    document.getElementById("paymentChoice").textContent = "Select a plan above";
    renderZenvoraUpiQr();
    if (!document.getElementById("paymentAdmin").classList.contains("hidden")) loadPaymentQueue();
  } catch (error) {
    status.textContent = error.message || "Could not submit payment. Please try again.";
  } finally { submit.disabled = false; }
});
function makeQueueText(value) {
  const el = document.createElement("span");
  el.textContent = String(value ?? "—");
  return el;
}
async function loadPaymentQueue() {
  const queue = document.getElementById("paymentQueue");
  queue.replaceChildren(makeQueueText("Loading…"));
  try {
    const requests = await window.ZENVORA_PAYMENT_STORE.list();
    queue.replaceChildren();
    if (!requests.length) { queue.append(makeQueueText("No payment requests yet.")); return; }
    requests.forEach(request => {
      const card = document.createElement("article");
      card.className = "payment-request";
      const details = document.createElement("div");
      const heading = document.createElement("b");
      heading.textContent = request.plan + " · ₹" + request.amount + " · " + request.status;
      const info = document.createElement("p");
      info.textContent = (request.email || request.uid) + " | UTR: " + (request.utr || "Not provided") + (request.note ? " | " + request.note : "");
      if (request.phone) {
        const phoneLine = document.createElement("p");
        phoneLine.textContent = "Mobile: " + request.phone;
        const callLink = document.createElement("a");
        callLink.href = "tel:" + request.phone;
        callLink.textContent = "Call user";
        callLink.className = "payment-call-link";
        phoneLine.append(" · ", callLink);
        details.append(phoneLine);
      }
      details.append(heading, info);
      card.append(details);
      if (request.status === "pending") {
        const actions = document.createElement("div");
        actions.className = "payment-actions";
        const approve = document.createElement("button");
        approve.type = "button"; approve.textContent = "Approve";
        approve.addEventListener("click", () => decidePayment(request, true));
        const reject = document.createElement("button");
        reject.type = "button"; reject.textContent = "Reject";
        reject.addEventListener("click", () => decidePayment(request, false));
        actions.append(approve, reject); card.append(actions);
      }
      queue.append(card);
    });
  } catch (error) { queue.replaceChildren(makeQueueText(error.message || "Could not load payment queue.")); }
}
async function decidePayment(request, approved) {
  if (!confirm((approved ? "Approve" : "Reject") + " this payment? Verify the incoming payment in your bank / UPI app first.")) return;
  try {
    await window.ZENVORA_PAYMENT_STORE.decide(request, approved);
    await loadPaymentQueue();
  } catch (error) { alert(error.message || "Could not update payment."); }
}
document.getElementById("refreshPayments").addEventListener("click", loadPaymentQueue);
window.addEventListener("zenvora-user-ready", event => {
  window.ZENVORA_CURRENT_UID = event.detail && event.detail.uid;
  const isAdmin = Boolean(event.detail && event.detail.isAdmin);
  const roleBadge = document.getElementById("roleBadge");
  if (roleBadge) { roleBadge.textContent = isAdmin ? "ADMIN" : "MEMBER"; roleBadge.classList.remove("hidden"); roleBadge.classList.toggle("admin", isAdmin); }
  document.getElementById("paymentAdmin").classList.toggle("hidden", !isAdmin);
  const adminLink = document.querySelector('[data-view="payments"]');
  if (adminLink) adminLink.querySelector(".nav-icon").textContent = isAdmin ? "₹" : "₹";
  if (isAdmin && !paymentsView.classList.contains("hidden")) loadPaymentQueue();
});
