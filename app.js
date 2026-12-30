/* Resilient top-level controls: keep navigation/menu responsive even if a later feature handler fails. */
document.addEventListener("click", event => {
  const target = event.target instanceof Element ? event.target.closest("#menuBtn, #sidebarClose, [data-view], a[href^=\"#\"]") : null;
  if (!target) return;
  if (target.id === "menuBtn") {
    event.preventDefault();
    event.stopImmediatePropagation();
    const sidebar = document.getElementById("sidebar");
    if (!sidebar) return;
    const open = sidebar.classList.toggle("open");
    target.setAttribute("aria-expanded", String(open));
    target.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    return;
  }
  if (target.id === "sidebarClose") {
    event.preventDefault();
    event.stopImmediatePropagation();
    document.getElementById("sidebar")?.classList.remove("open");
    document.getElementById("menuBtn")?.setAttribute("aria-expanded", "false");
    document.getElementById("menuBtn")?.setAttribute("aria-label", "Open menu");
    return;
  }
  const view = target.dataset.view || target.getAttribute("href")?.slice(1);
  if (view && ["home","academy","ai","labs","play","connect","plans","payments","profile","saved"].includes(view) && typeof navigateTo === "function") {
    event.preventDefault();
    event.stopImmediatePropagation();
    navigateTo(view);
  }
}, true);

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
function showView(view, options = {}) {
  const safeView = Object.prototype.hasOwnProperty.call(titles, view) ? view : "home";
  const item = titles[safeView];
  const isHome = safeView === "home";
  const isAI = safeView === "ai";
  const isPayments = safeView === "payments";

  homeView.classList.toggle("hidden", !isHome);
  aiView.classList.toggle("hidden", !isAI);
  paymentsView.classList.toggle("hidden", !isPayments);
  genericView.classList.toggle("hidden", isHome || isAI || isPayments);
  crumbName.textContent = item[0];

  if (!isHome && !isAI && !isPayments) renderGeneric(safeView);

  navLinks.forEach(link => {
    const active = link.dataset.view === safeView;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  const activeView = isAI ? aiView : (isHome ? homeView : (isPayments ? paymentsView : genericView));
  activeView.classList.remove("view-enter");
  void activeView.offsetWidth;
  activeView.classList.add("view-enter");

  if (isPayments && window.ZENVORA_CURRENT_UID === window.ZENVORA_IS_ADMIN_UID) loadPaymentQueue();
  closeMobileNavigation();
  if (!options.preserveScroll) window.scrollTo({ top: 0, behavior: "auto" });
  return safeView;
}

function navigateTo(view, options = {}) {
  if (!Object.prototype.hasOwnProperty.call(titles, view)) view = "home";
  const nextHash = "#" + view;
  if (options.history !== false && location.hash !== nextHash) history.pushState({ zenvoraView: view }, "", nextHash);
  return showView(view);
}

/* Full learning workspace views */
const learnerProgress = {};
function learnerKey(){ return "zenvora-learning-" + (window.ZENVORA_CURRENT_UID || "guest"); }
function readLearning(){ try{return JSON.parse(localStorage.getItem(learnerKey())||'{"done":[],"saved":[]}')}catch{return {done:[],saved:[]}} }
function writeLearning(data){localStorage.setItem(learnerKey(),JSON.stringify(data));}
function safeText(value){return String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));}
function courseDoneCount(course){const p=readLearning();return p.done.filter(x=>x.startsWith(course.id+":")).length;}
function courseCard(course){const done=courseDoneCount(course),total=course.modules.reduce((n,m)=>n+m[1].length,0),saved=readLearning().saved||[],isSaved=saved.includes("course:"+course.id),locked=course.accessTier==="extended"&&!hasExtendedCourseAccess();return '<article class="learning-card '+(locked?"course-locked":"")+'"><div class="learning-card-top"><span class="learning-icon '+course.color+'">'+course.icon+'</span><span class="course-access-tag">'+(locked?"PRO · PREMIUM":course.accessTier==="extended"?"EXTENDED PASS":"CORE COURSE")+'</span><button class="filter-chip" data-save="'+course.id+'"> '+(isSaved?"♥ Saved":"♡ Save")+'</button></div><div class="eyebrow">'+course.category+' · '+course.duration+'</div><h3>'+course.title+'</h3><p>'+course.description+'</p><div class="learning-progress"><i style="width:'+Math.round(done/Math.max(total,1)*100)+'%"></i></div><small>'+done+'/'+total+' lessons completed</small><button class="primary-btn" data-course="'+course.id+'">'+(locked?"Unlock with Pro / Premium ↗":"Open course ↗")+'</button></article>';}
function bindCourseCards(){genericView.querySelectorAll("[data-course]").forEach(b=>b.onclick=()=>openCourse(b.dataset.course));genericView.querySelectorAll("[data-save]").forEach(b=>b.onclick=()=>{const p=readLearning();p.saved=p.saved||[];const k="course:"+b.dataset.save;p.saved=p.saved.includes(k)?p.saved.filter(x=>x!==k):[...p.saved,k];writeLearning(p);b.textContent=p.saved.includes(k)?"♥ Saved":"♡ Save";});}
function isZenvoraAdmin(){return Boolean(window.ZENVORA_IS_ADMIN===true||(window.ZENVORA_CURRENT_UID&&window.ZENVORA_CURRENT_UID===window.ZENVORA_IS_ADMIN_UID));}
function hasActiveSubscription(){if(isZenvoraAdmin())return true;const s=window.ZENVORA_SUBSCRIPTION;if(!s||s.status!=="active"||!s.expiresAt)return false;const t=s.expiresAt&&typeof s.expiresAt.toMillis==="function"?s.expiresAt.toMillis():new Date(s.expiresAt).getTime();return Number.isFinite(t)&&t>Date.now();}
function hasExtendedCourseAccess(){if(isZenvoraAdmin())return true;const sub=window.ZENVORA_SUBSCRIPTION||{};const raw=sub.plan||sub.planId||sub.tier||sub.name||sub.package||"";const plan=String(raw).toLowerCase();return sub.status==="active"&&["pro","premium"].includes(plan);}
function renderSubscriptionLock(){const expired=Boolean(window.ZENVORA_SUBSCRIPTION&&window.ZENVORA_SUBSCRIPTION.status==="active");genericView.innerHTML='<section class="panel subscription-lock"><div class="eyebrow">MEMBERSHIP REQUIRED</div><h1>'+(expired?"Your subscription has expired.":"Unlock your learning journey.")+'</h1><p class="subheading">'+(expired?"Your paid learning access is locked. Renew to continue.":"An active, admin-verified subscription is required to open courses, lessons, labs and challenges.")+'</p><button class="primary-btn" id="subscriptionChoosePlan">View membership plans ↗</button></section>';document.getElementById("subscriptionChoosePlan").onclick=()=>navigateTo("plans");}
function renderAcademy(){
 if(!hasActiveSubscription()){renderSubscriptionLock();return;}
 const courses=window.ZENVORA_COURSES||[];
 const categories=["All","Creative","Technology"];
 const videos=window.ZENVORA_VIDEOS||[];
 genericView.innerHTML='<div class="welcome-row"><div><div class="eyebrow">ZENVORA LEARNING LIBRARY</div><h1>Explore the <em>Academy.</em></h1><p class="subheading">13 learning tracks: 6 core courses plus 7 Pro and Premium exclusive courses, with guided lessons and practical projects.</p></div><span class="learning-chip">13 LEARNING PATHS · 7 EXTENDED</span></div><div class="learning-toolbar">'+categories.map(c=>'<button class="filter-chip" data-category="'+c+'">'+c+'</button>').join("")+'</div><div class="learning-grid" id="courseGrid">'+courses.map(courseCard).join("")+'</div><section class="panel resource-panel"><div class="eyebrow">VIDEO CLASSROOM</div><h3>Featured course lessons</h3><p>Watch curated tutorials inside the Academy. If a creator disables embedding, use the lesson link to open it on YouTube.</p><div class="video-library-grid">'+videos.map(v=>'<article class="video-library-card">'+(v.embed===false?'<a class="video-embed-fallback" href="'+safeText(v.url||("https://www.youtube.com/results?search_query="+encodeURIComponent(v.course+" tutorial")))+'" target="_blank" rel="noopener">▶<span>Open lesson video ↗</span></a>':'<div class="video-embed-wrap"><iframe src="https://www.youtube.com/embed/'+encodeURIComponent(v.id)+'?playsinline=1&rel=0'" title="'+safeText(v.title)+'" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>')+'<b>'+safeText(v.title)+'</b><small>'+safeText(v.course)+' · '+safeText(v.source)+'</small><a class="resource-link" href="'+safeText(v.url||("https://www.youtube.com/watch?v="+v.id))+'" target="_blank" rel="noopener">Watch lesson ↗</a></article>').join("")+'</div></section><section class="panel resource-panel"><div class="eyebrow">LEARNING TOOLKIT</div><h3>Official documentation & practice</h3><div class="resource-grid">'+(window.ZENVORA_RESOURCES||[]).map(r=>'<a class="resource-link" href="'+safeText(r[2])+'" target="_blank" rel="noopener"><b>'+safeText(r[0])+' ↗</b><small>'+safeText(r[1])+'</small></a>').join("")+'</div></section><footer>© 2026 ZENVORA V 2.0 <span>Learn by doing.</span></footer>';
 bindCourseCards();
 genericView.querySelectorAll("[data-category]").forEach(b=>b.addEventListener("click",()=>{genericView.querySelectorAll("[data-category]").forEach(x=>x.classList.toggle("selected",x===b));document.getElementById("courseGrid").innerHTML=courses.filter(course=>b.dataset.category==="All"||course.category===b.dataset.category).map(courseCard).join("");bindCourseCards();}));
 genericView.querySelector('[data-category="All"]').classList.add("selected");
}
function openCourse(id){
 if(!hasActiveSubscription()){renderSubscriptionLock();return;}
 const c=(window.ZENVORA_COURSES||[]).find(x=>x.id===id);if(!c)return;if(c.accessTier==="extended"&&!hasExtendedCourseAccess()){navigateTo("plans");return;}
 const p=readLearning(),total=c.modules.reduce((n,m)=>n+m[1].length,0),done=courseDoneCount(c);
 const videos=(window.ZENVORA_VIDEOS||[]).filter(v=>v.courseId===c.id);
 genericView.innerHTML='<button class="back-link" id="backAcademy">← All courses</button><div class="welcome-row"><div><div class="eyebrow">'+safeText(c.category)+' · '+safeText(c.level)+' · '+safeText(c.duration)+'</div><h1>'+safeText(c.title)+'</h1><p class="subheading">'+safeText(c.description)+'</p></div><span class="learning-icon '+safeText(c.color)+'">'+safeText(c.icon)+'</span></div><section class="panel course-overview"><div class="eyebrow">CAPSTONE PROJECT</div><h3>'+safeText(c.project)+'</h3><div class="learning-progress"><i style="width:'+Math.round(done/Math.max(total,1)*100)+'%"></i></div><small>'+done+' of '+total+' lessons complete</small><div class="lesson-actions"><button class="primary-btn" id="askCourseZeno">Ask Zeno for a study plan ↗</button></div></section>'+(c.software?'<section class="panel course-overview"><div class="eyebrow">SUPPORTED WORKSPACES</div><b>Desktop / PC</b><p>'+c.software.desktop.map(safeText).join(' · ')+'</p><b>Mobile / Phone</b><p>'+c.software.mobile.map(safeText).join(' · ')+'</p></section>':'')+(videos.length?'<section class="panel resource-panel"><div class="eyebrow">COURSE VIDEOS</div><h3>Watch before you practise</h3><div class="video-library-grid">'+videos.map(v=>'<article class="video-library-card">'+(v.embed===false?'<a class="video-embed-fallback" href="'+safeText(v.url||("https://www.youtube.com/results?search_query="+encodeURIComponent(v.course+" tutorial")))+'" target="_blank" rel="noopener">▶<span>Open video lesson ↗</span></a>':'<div class="video-embed-wrap"><iframe src="https://www.youtube.com/embed/'+encodeURIComponent(v.id)+'?playsinline=1&rel=0'" title="'+safeText(v.title)+'" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>')+'<b>'+safeText(v.title)+'</b><small>'+safeText(v.source)+'</small><a class="resource-link" href="'+safeText(v.url||("https://www.youtube.com/watch?v="+v.id))+'" target="_blank" rel="noopener">Open video ↗</a></article>').join("")+'</div></section>':'')+renderCourseGuide(c)+'<div class="module-list">'+c.modules.map((m,i)=>'<section class="panel module-card"><div class="module-head"><span class="module-number">0'+(i+1)+'</span><div><div class="eyebrow">MODULE '+(i+1)+'</div><h3>'+safeText(m[0])+'</h3></div></div>'+m[1].map((lesson,j)=>{const key=c.id+':'+i+':'+j,checked=p.done.includes(key);return '<div class="lesson-row"><span class="lesson-state">'+(checked?'✓':'○')+'</span><div><b>'+safeText(lesson)+'</b><small>Lesson '+(j+1)+' · 10–25 min</small></div><button class="outline-btn" data-lesson="'+i+':'+j+'">'+(checked?'Review lesson':'Study lesson')+' ↗</button></div>';}).join("")+'</section>').join("")+'</div>';
 document.getElementById("backAcademy").onclick=renderAcademy;
 document.getElementById("askCourseZeno").onclick=()=>{navigateTo("ai");chatInput.value="Create a step-by-step study plan for my "+c.title+" course. Include weekly goals, practice tasks, a capstone checklist and ways to evaluate my work.";chatInput.focus();};
 genericView.querySelectorAll("[data-lesson]").forEach(b=>b.onclick=()=>openLesson(c,iParse(b.dataset.lesson),b));
}
function iParse(v){return v.split(":").map(Number);}

function courseGuideFor(c){return (window.ZENVORA_COURSE_GUIDES||{})[c.id]||{};}
function renderCourseGuide(c){
 const g=courseGuideFor(c);
 if(!g.intro)return "";
 const list=a=>'<ul>'+a.map(x=>'<li>'+safeText(x)+'</li>').join("")+'</ul>';
 return '<section class="panel course-guide-panel"><div class="eyebrow">YOUR LEARNING ROADMAP</div><h3>What you will actually learn</h3><p>'+safeText(g.intro)+'</p><div class="course-guide-grid"><div><h4>Learning outcomes</h4>'+list(g.outcomes||[])+'</div><div><h4>Before you begin</h4><p>'+safeText(g.prerequisites||"No prior experience required.")+'</p><h4>Core concepts</h4>'+list(g.concepts||[])+'</div></div><div class="guide-workflow"><h4>Recommended workflow</h4>'+list(g.workflow||[])+'</div><div class="guide-example"><b>Real-world example</b><p>'+safeText(g.example||"Apply each concept in a small project.")+'</p></div><div class="guide-mistakes"><h4>Common mistakes to avoid</h4>'+list(g.mistakes||[])+'</div><div class="guide-assessment"><b>How your learning will be checked</b><p>'+safeText(g.assessment||c.project)+'</p></div></section>';
}
function renderLessonStudyGuide(c,mi,li){
 const g=courseGuideFor(c),module=c.modules[mi],topic=module[1][li];
 const concepts=(g.concepts||[]).slice(0,4),steps=(g.workflow||[]).slice(0,4),mistakes=(g.mistakes||[]).slice(0,4);
 const focus='This lesson focuses on “'+topic+'” within the module “'+module[0]+'”.';
 const task='Create a small, visible result that demonstrates “'+topic+'”. Start with the simplest version, test it, improve one thing, and save evidence of the result.';
 return '<section class="lesson-rich-intro"><span class="lesson-kicker">ZENVORA STUDY NOTES · TEXT-FIRST</span><p>'+safeText(focus)+'</p><p>'+safeText(g.intro||c.description)+'</p></section><section class="lesson-rich-section"><h3>1. Understand the idea</h3><p>Do not memorise the title alone. Connect it to the wider workflow of '+safeText(c.title)+'. The key is to understand what problem this skill solves, what input it needs, what result it produces and how you can tell whether that result is correct.</p>'+concepts.map((x,i)=>'<div class="lesson-concept"><b>Key concept '+(i+1)+'</b><p>'+safeText(x)+'</p></div>').join("")+'</section><section class="lesson-rich-section"><h3>2. Follow this practical method</h3><ol>'+steps.map(x=>'<li>'+safeText(x)+'</li>').join("")+'</ol></section><section class="lesson-rich-section"><h3>3. See it in context</h3><p>'+safeText(g.example||c.project)+'</p><p><b>Apply it to this lesson:</b> '+safeText(task)+'</p></section><section class="lesson-rich-section"><h3>4. Common mistakes</h3><ul>'+mistakes.map(x=>'<li>'+safeText(x)+'</li>').join("")+'</ul></section><section class="lesson-rich-section lesson-practice"><h3>5. Your practice assignment</h3><p>'+safeText(task)+'</p><ol><li>Write down what you are trying to achieve.</li><li>Complete the task in small steps and keep the first working version.</li><li>Test the result and identify one thing that can be improved.</li><li>Save a screenshot, project file, code snippet or short written reflection.</li></ol></section><section class="lesson-rich-section lesson-checkpoint"><h3>6. Check your understanding</h3><p>Before marking this lesson complete, explain the concept in your own words, name one real use case, and describe one mistake you now know how to avoid.</p><div class="lesson-actions"><button class="outline-btn" id="askLessonZeno">✦ Ask Zeno to explain this lesson ↗</button><button class="primary-btn" id="completeLesson">Mark lesson complete ✓</button></div></section>';
}


function courseGuideFor(c){return (window.ZENVORA_COURSE_GUIDES||{})[c.id]||{};}
function renderCourseGuide(c){
 const g=courseGuideFor(c),list=a=>'<ul>'+a.map(x=>'<li>'+safeText(x)+'</li>').join("")+'</ul>';
 if(!g.intro)return "";
 return '<section class="panel course-guide-panel"><div class="eyebrow">TEXT-FIRST LEARNING ROADMAP</div><h3>Learn beyond the videos</h3><p>'+safeText(g.intro)+'</p><div class="course-guide-grid"><div><h4>What you will learn</h4>'+list(g.outcomes||[])+'</div><div><h4>Recommended workflow</h4>'+list(g.workflow||[])+'</div></div><div class="guide-mistakes"><h4>Common mistakes to avoid</h4>'+list(g.mistakes||[])+'</div><div class="guide-assessment"><b>Final course project</b><p>'+safeText(g.assessment||c.project)+'</p></div></section>';
}
function openLesson(c,ij,button){
 if(!hasActiveSubscription()){renderSubscriptionLock();return;}
 const [mi,li]=ij,lesson=c.modules[mi][1][li],key=c.id+":"+mi+":"+li,p=readLearning(),done=p.done.includes(key),g=courseGuideFor(c);
 const video=(window.ZENVORA_VIDEOS||[]).find(v=>v.courseId===c.id);
 const videoBlock=video?'<section class="panel lesson-video"><div class="eyebrow">OPTIONAL VIDEO SUPPORT</div><h3>'+safeText(video.title)+'</h3>'+(video.embed===false?'<a class="video-embed-fallback" href="'+safeText(video.url||("https://www.youtube.com/results?search_query="+encodeURIComponent(video.course+" tutorial")))+'" target="_blank" rel="noopener">▶<span>Open official lesson resource ↗</span></a>':'<div class="video-embed-wrap"><iframe src="https://www.youtube.com/embed/'+encodeURIComponent(video.id)+'" title="'+safeText(video.title)+'" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>')+'<a class="resource-link" href="'+safeText(video.url||("https://www.youtube.com/watch?v="+video.id))+'" target="_blank" rel="noopener">Open video resource ↗</a><small>Videos are supplementary. Written notes and practice are the main lesson.</small></section>':'';
 const task='Create a small result that demonstrates “'+lesson+'”. Work in small steps, test it, improve one thing and save evidence.';
 const items=(g.outcomes||[]).slice(0,4),steps=(g.workflow||[]).slice(0,4),mistakes=(g.mistakes||[]).slice(0,4);
 genericView.innerHTML='<button class="back-link" id="backCourse">← Back to '+safeText(c.title)+'</button><div class="welcome-row"><div><div class="eyebrow">MODULE '+(mi+1)+' · LESSON '+(li+1)+'</div><h1>'+safeText(lesson)+'</h1><p class="subheading">'+safeText(c.title)+'</p></div><span class="learning-icon '+safeText(c.color)+'">'+safeText(c.icon)+'</span></div><section class="lesson-rich-intro"><span class="lesson-kicker">ZENVORA STUDY NOTES · TEXT FIRST</span><p>'+safeText(g.intro||c.description)+'</p><p><b>Lesson focus:</b> '+safeText(lesson)+' — understand the purpose, the key terms, the workflow and how to check whether your result is correct.</p></section><section class="lesson-rich-section"><h3>1. What you should understand</h3><p>By the end of this lesson, connect this topic to the complete '+safeText(c.title)+' workflow. Do not only memorise a button or definition: understand what problem the skill solves, what inputs it needs and what a good result looks like.</p><ul>'+items.map(x=>'<li>'+safeText(x)+'</li>').join("")+'</ul></section><section class="lesson-rich-section"><h3>2. Step-by-step learning method</h3><ol>'+steps.map(x=>'<li>'+safeText(x)+'</li>').join("")+'</ol><p>Apply each step to the exact lesson topic. Pause after every step and verify the result before moving on.</p></section><section class="lesson-rich-section"><h3>3. Practice assignment</h3><p>'+safeText(task)+'</p><ol><li>Write down the outcome you want.</li><li>Complete the simplest working version.</li><li>Test it and identify one weakness.</li><li>Improve the result and save a screenshot, project file, code snippet or written reflection.</li></ol></section><section class="lesson-rich-section"><h3>4. Mistakes to watch for</h3><ul>'+mistakes.map(x=>'<li>'+safeText(x)+'</li>').join("")+'</ul></section><section class="lesson-rich-section lesson-checkpoint"><h3>5. Check your understanding</h3><p>Explain this lesson in your own words, give one real use case and name one mistake you can now avoid. If you cannot explain it simply, ask Zeno to teach it again with a different example.</p><div class="lesson-actions"><button class="outline-btn" id="askLessonZeno">✦ Ask Zeno to teach this lesson ↗</button><button class="primary-btn" id="completeLesson">'+(done?'Completed ✓':'Mark lesson complete ✓')+'</button></div></section>'+videoBlock;
 document.getElementById("backCourse").onclick=()=>openCourse(c.id);
 document.getElementById("askLessonZeno").onclick=()=>{
  navigateTo("ai");
  chatInput.value="You are my personal instructor inside Zenvora V 2.0. Teach me this lesson properly, not with a short summary. Course: "+c.title+". Module: "+c.modules[mi][0]+". Exact lesson: "+lesson+". Course context: "+(g.intro||c.description)+". Explain from first principles in clear steps; define important terms; use a relatable analogy; give a worked example; show a practical workflow; explain common mistakes; give me a beginner exercise and a harder challenge; then ask me 3 understanding questions one at a time and correct my answers patiently. Do not assume I watched a video. Match my language (Hindi/Hinglish/English) and adapt to my level.";
  chatInput.focus();
 };
 document.getElementById("completeLesson").onclick=()=>{const state=readLearning();if(!state.done.includes(key))state.done.push(key);writeLearning(state);openCourse(c.id);};
}

function renderGeneric(view){
 if(["academy","labs","play"].includes(view)&&!hasActiveSubscription()){renderSubscriptionLock();return;}
 if(view==="academy"){renderAcademy();return;}
 const pageData={
  labs:["Labs","Turn your new skills into portfolio-ready work.",(window.ZENVORA_LABS||[]).map(x=>'<article class="panel"><div class="eyebrow">'+safeText(x[1])+' · '+safeText(x[3])+'</div><h3>'+safeText(x[0])+'</h3><p>'+safeText(x[2])+'</p><button class="outline-btn" data-open-ai="'+safeText(x[0])+'">Plan this project with Zeno ↗</button></article>').join("")],
  play:["Zenvora Play","Practice, earn milestones and build consistency.",(window.ZENVORA_CHALLENGES||[]).map(x=>'<article class="panel"><div class="eyebrow">'+safeText(x[2])+' · '+x[3]+' XP</div><h3>'+safeText(x[0])+'</h3><p>'+safeText(x[1])+'</p><button class="outline-btn" data-open-ai="'+safeText(x[0])+'">Get challenge guidance ↗</button></article>').join("")],
  connect:["Connect","A space for collaboration and shared learning.",'<article class="panel"><h3>Community features are coming soon</h3><p>For now, use Zeno to plan a collaboration, get feedback and organise your learning goals.</p><button class="primary-btn" data-go-ai>Talk to Zeno ↗</button></article>'],
  profile:["My Profile","Your learning identity and personal progress.",'<article class="panel"><h3>Your learning progress</h3><p>Course completion is tracked on this device. Sign-in synced progress will be added when cloud progress storage is connected.</p><button class="primary-btn" data-go-academy>Continue learning ↗</button></article>'],
  saved:["Saved items","Your saved courses and learning resources.",'<article class="panel"><h3>Saved courses</h3><div id="savedCourses"></div></article>']
 };
 if(view==="plans"){renderPlansPage();return;}
 const d=pageData[view]||["Page not found","Choose a section from the navigation.",'<button class="primary-btn" data-go-home>Go to overview</button>'];
 genericView.innerHTML='<div class="welcome-row"><div><div class="eyebrow">ZENVORA WORKSPACE</div><h1>'+d[0]+'</h1><p class="subheading">'+d[1]+'</p></div></div><div class="generic-cards">'+d[2]+'</div><footer>© 2026 ZENVORA V 2.0 <span>Learn. Build. Evolve.</span></footer>';
 genericView.querySelectorAll("[data-open-ai]").forEach(b=>b.onclick=()=>{navigateTo("ai");chatInput.value="Help me with this Zenvora project or challenge: "+b.dataset.openAi+". Give me steps, a checklist and a way to evaluate the result.";chatInput.focus();});
 genericView.querySelector("[data-go-ai]")?.addEventListener("click",()=>navigateTo("ai"));
 genericView.querySelector("[data-go-academy]")?.addEventListener("click",()=>navigateTo("academy"));
 genericView.querySelector("[data-go-home]")?.addEventListener("click",()=>navigateTo("home"));
 if(view==="saved"){const box=document.getElementById("savedCourses"),saved=readLearning().saved||[];box.innerHTML=(window.ZENVORA_COURSES||[]).filter(x=>saved.includes("course:"+x.id)).map(courseCard).join("")||"<p>No saved courses yet. Save a course from Academy.</p>";bindCourseCards();}
}
function renderPlansPage(){
 const plans=[
  {id:"Basic",price:50,duration:30,kicker:"CORE LEARNING PASS",tag:"Best entry price",intro:"Start learning real, useful skills without paying for an expensive course bundle.",sections:[
   ["All 6 core courses",["DaVinci Resolve video editing","CapCut PC + Mobile editing","KwaiCut mobile editing","JavaScript programming","Python programming","AI & Prompt Designing fundamentals"]],
   ["Learn by doing",["Full beginner learning paths and lesson lists","Curated video lessons with YouTube links/embeds where available","Course-wise practical assignments and capstone briefs","Zeno AI help to explain concepts and plan your practice"]],
   ["Your learning toolkit",["Personal course bookmarks and learning progress","Starter creator, coding and AI prompt examples"]]
  ]},
  {id:"Pro",price:149,duration:90,kicker:"EXTENDED LEARNING PASS",tag:"3-month access",intro:"Three months of access to all 6 core courses plus 7 exclusive extended learning tracks.",sections:[
   ["Everything in Basic",["All 6 core Academy courses","Unlock all 7 extended courses: AI Music, Rockstar Editor, GTA V Modding, Blender 3D, Blender Animation, Mobile Editing and Digital Ownership"]],
   ["More time to practise",["90 days of course, lesson and video-resource access","Keep working through practical assignments and capstone briefs","Continue saved courses and learning progress while the plan is active"]]
  ]},
  {id:"Premium",price:299,duration:180,kicker:"LONG-TERM LEARNING PASS",tag:"6-month access",intro:"Six months of uninterrupted access to all 6 core courses plus 7 exclusive extended learning tracks.",sections:[
   ["Everything in Pro",["All 6 core courses plus all 7 extended courses","Full access to every currently published Academy track and learning resource"]],
   ["Extended practice window",["180 days of course, lesson and video-resource access","More time to complete practical assignments and capstone briefs","Continue saved courses and learning progress while the plan is active"]]
  ]}
 ];
 genericView.innerHTML='<div class="welcome-row"><div><div class="eyebrow">ZENVORA MEMBERSHIPS · FLEXIBLE VALIDITY</div><h1>Unlock more than <em>just lessons.</em></h1><p class="subheading">Choose the membership duration that fits your learning schedule. All plans unlock the currently published paid learning library for their active period.</p></div></div><div class="plan-grid">'+plans.map(p=>'<article class="panel plan-card '+(p.id==="Pro"?"plan-featured":"")+'"><div class="eyebrow">'+p.kicker+'</div><h2>'+p.id+'</h2><p class="plan-price">₹'+p.price+' <small>/ '+(p.duration===30?'1 month':p.duration===90?'3 months':'6 months')+'</small></p><span class="plan-tag">'+p.tag+'</span><p class="plan-intro">'+p.intro+'</p>'+p.sections.map(s=>'<section class="plan-benefit-group"><h3>'+s[0]+'</h3><ul class="plan-benefits">'+s[1].map(b=>'<li><span>✓</span> '+b+'</li>').join("")+'</ul></section>').join("")+'<button class="primary-btn payment-select" data-plan="'+p.id+'" data-amount="'+p.price+'">Unlock '+p.id+' ↗</button></article>').join("")+'</div><section class="panel plan-faq"><h3>How membership works</h3><p>Validity starts from admin approval: Basic 1 month, Pro 3 months and Premium 6 months. Access starts only after admin verification. Membership is not auto-renewing.</p><p><b>Course access:</b> Basic includes the 6 core courses only. Pro (90 days) and Premium (180 days) include all 6 core courses plus the 7 new extended courses.</p><p><b>Renewal:</b> Membership is not auto-renewing. Submit a new payment request when your membership period ends.</p></section><footer>© 2026 ZENVORA V 2.0 <span>Learn more. Build more.</span></footer>';
 genericView.querySelectorAll(".payment-select").forEach(b=>b.addEventListener("click",()=>{navigateTo("payments");const target=document.querySelector('#paymentsView .payment-select[data-plan="'+b.dataset.plan+'"]');if(target)target.click();}));
}

document.addEventListener("click", event => {
 const target=event.target instanceof Element?event.target.closest('[data-view],a[href^="#"]'):null;
 if(!target)return;
 const raw=target.dataset.view||target.getAttribute("href")?.slice(1);
 if(!Object.prototype.hasOwnProperty.call(titles,raw))return;
 event.preventDefault();
 navigateTo(raw);
});
window.addEventListener("popstate", () => showView(location.hash.slice(1) || "home"));
window.addEventListener("hashchange", () => { const v=location.hash.slice(1)||"home"; if(Object.prototype.hasOwnProperty.call(titles,v)) showView(v); });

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

document.getElementById("videoDetails").addEventListener("click", () => navigateTo("academy"));
document.getElementById("todayDate").textContent = new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const chatMessages = document.getElementById("chatMessages");
const sendBtn = document.getElementById("sendBtn");
let previousInteractionId = null;
let previousInteractionModel = null;
let isSending = false;
let activeUserKey = null;
let personalMemory = "";

function resetZenoSession() {
  previousInteractionId = null;
  previousInteractionModel = null;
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
    previousInteractionModel = data.model || null;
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

function recentZenoHistory() {
  return Array.from(chatMessages.querySelectorAll(".chat-message:not(.thinking-message)"))
    .slice(0, -1).slice(-8).map(row => ({
      role: row.classList.contains("user") ? "user" : "assistant",
      text: row.querySelector(".message-bubble")?.textContent || ""
    })).filter(item => item.text.trim());
}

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
  thinkingLabel.textContent = "Zeno is preparing a quick answer";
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
        previousInteractionModel,
        history: recentZenoHistory(),
        memory: previousInteractionId ? "" : personalMemory
      })
    });
    const data = await response.json().catch(() => ({}));
    pending.remove();
    if (!response.ok) throw new Error(data.error || "Zeno could not respond. Please try again.");

    previousInteractionId = data.interactionId || null;
    previousInteractionModel = data.model || previousInteractionModel || null;
    const reply = data.reply || "I couldn't create a response. Please try again.";
    addMessage("assistant", reply);

    Promise.all([
      historyWrite,
      store.saveMessage("assistant", reply),
      store.saveSession(previousInteractionId, previousInteractionModel)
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
const initial = location.hash.slice(1) || "home";
showView(Object.prototype.hasOwnProperty.call(titles, initial) ? initial : "home");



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
    document.getElementById("paymentChoice").textContent = selectedPaymentPlan.plan + " — ₹" + selectedPaymentPlan.amount + " / " + ({Basic:"1 month",Pro:"3 months",Premium:"6 months"})[selectedPaymentPlan.plan];
    renderZenvoraUpiQr();
    document.getElementById("upiQrStatus").textContent = "QR ready for ₹" + selectedPaymentPlan.amount + ". Verify the payee name in your UPI app before paying.";
    document.getElementById("paymentStatus").textContent = "Tap Pay via UPI, complete payment in your UPI app, then return here to submit.";
    document.getElementById("payViaUpi").textContent = "Pay ₹" + selectedPaymentPlan.amount + " via UPI ↗";
  });
});
document.getElementById("payViaUpi")?.addEventListener("click", () => {
  const status = document.getElementById("paymentStatus");
  if (!selectedPaymentPlan) { status.textContent = "Choose a plan first."; return; }
  const params = "pa=" + encodeURIComponent(ZENVORA_UPI_ID)
    + "&pn=" + encodeURIComponent("Zenvora")
    + "&am=" + encodeURIComponent(selectedPaymentPlan.amount.toFixed(2))
    + "&tn=" + encodeURIComponent("Zenvora " + selectedPaymentPlan.plan + " membership")
    + "&cu=INR";
  const upiLink = "upi://pay?" + params;
  const androidIntent = "intent://pay?" + params + "#Intent;scheme=upi;end";
  status.textContent = "Opening UPI app chooser… If it does not open, use the QR code or copy the UPI ID below.";
  // Android Chrome resolves the generic intent to any installed UPI app.
  // Try a new browsing context first; retain a direct UPI-scheme fallback.
  const opened = window.open(androidIntent, "_blank");
  if (!opened) {
    const link = document.createElement("a");
    link.href = upiLink; link.target = "_self"; link.rel = "noopener";
    document.body.appendChild(link); link.click(); link.remove();
  }
  window.setTimeout(() => {
    if (document.visibilityState === "visible" && status.textContent.startsWith("Opening UPI app")) {
      status.textContent = "UPI app did not open? Scan the QR code with any UPI app, or copy UPI ID: " + ZENVORA_UPI_ID;
    }
  }, 2200);
});
/* Admin-only UPI sandbox simulation. It never writes payment or subscription records. */
(function initPaymentSandbox(){
  const panel=document.getElementById("paymentTestPanel");
  const status=document.getElementById("paymentTestStatus");
  const planSelect=document.getElementById("paymentTestPlan");
  if(!panel||!status||!planSelect)return;
  const reveal=()=>{panel.classList.toggle("hidden",window.ZENVORA_IS_ADMIN!==true);};
  reveal();
  window.addEventListener("zenvora-user-ready",reveal);
  document.getElementById("simulateUpiSuccess")?.addEventListener("click",()=>{
    if(window.ZENVORA_IS_ADMIN!==true){status.textContent="Admin access required.";return;}
    const plan=planSelect.value, amounts={Basic:50,Pro:149,Premium:299};
    const ref="TEST-UPI-SUCCESS-"+Date.now().toString(36).toUpperCase();
    status.textContent="✓ SIMULATED SUCCESS · "+plan+" · ₹"+amounts[plan]+" · Ref: "+ref+". Sandbox only: no real payment request or subscription was created.";
    status.dataset.result="success";
  });
  document.getElementById("sendAdminTestEmail")?.addEventListener("click",async()=>{
    const emailStatus=document.getElementById("testEmailStatus");
    if(window.ZENVORA_IS_ADMIN!==true){emailStatus.textContent="Admin access required.";return;}
    const button=document.getElementById("sendAdminTestEmail"); button.disabled=true; emailStatus.textContent="Sending test email…";
    try {
      const token=await window.ZENVORA_GET_ID_TOKEN?.();
      if(!token) throw new Error("Admin session expired. Sign in again.");
      const response=await fetch(window.ZENVORA_API_BASE+"/api/payment-email",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},body:JSON.stringify({testMode:true})});
      const responseText=await response.text();
      let result;
      try { result=JSON.parse(responseText); }
      catch { throw new Error("Email API returned a server error ("+response.status+"). Check Vercel function logs."); }
      if(!response.ok||!result.sent) throw new Error(result.error||"Email send failed.");
      emailStatus.textContent="✓ Test email sent to "+result.recipient+". Check Inbox, Spam and Promotions.";
    } catch(error) { emailStatus.textContent="✕ "+(error.message||"Could not send test email."); }
    finally {button.disabled=false;}
  });
  document.getElementById("simulateUpiFailure")?.addEventListener("click",()=>{
    if(window.ZENVORA_IS_ADMIN!==true){status.textContent="Admin access required.";return;}
    const plan=planSelect.value, amounts={Basic:50,Pro:149,Premium:299};
    status.textContent="✕ SIMULATED FAILURE · "+plan+" · ₹"+amounts[plan]+" · Reason: Payment declined / cancelled. Sandbox only: no real payment request or subscription was created.";
    status.dataset.result="failure";
  });
})();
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
    try { await window.ZENVORA_COMPLETE_ONBOARDING?.(); } catch (onboardingError) { console.error("Could not save onboarding completion:", onboardingError); }
    window.ZENVORA_ONBOARDING?.complete();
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
let adminAccountCache = [];
function adminDate(value) {
  const date = value?.toDate?.() || (value ? new Date(value) : null);
  return date && Number.isFinite(date.getTime()) ? date.toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}) : "—";
}
function renderAdminAccounts() {
  const host = document.getElementById("adminAccountsList");
  if (!host) return;
  const term = (document.getElementById("adminAccountSearch")?.value || "").trim().toLowerCase();
  const filtered = adminAccountCache.filter(account =>
    [account.displayName,account.email,account.uid].some(value => String(value || "").toLowerCase().includes(term)));
  host.replaceChildren();
  if (!filtered.length) { host.textContent = term ? "No matching accounts." : "No registered accounts found."; return; }
  const table = document.createElement("div"); table.className = "admin-account-list";
  filtered.forEach(account => {
    const sub = account.subscription || {};
    const expiry = sub.expiresAt?.toDate?.() || (sub.expiresAt ? new Date(sub.expiresAt) : null);
    const active = sub.status === "active" && expiry && expiry > new Date();
    const row = document.createElement("article"); row.className = "panel";
    const title = document.createElement("h3"); title.textContent = account.displayName || account.email || "Zenvora member";
    const meta = document.createElement("p"); meta.textContent = (account.email || "No email") + " · UID: " + account.uid;
    const status = document.createElement("p"); status.textContent = active ? sub.plan + " · Active until " + adminDate(sub.expiresAt) : (sub.status === "revoked" ? "Membership revoked" : sub.status === "active" ? "Membership expired" : "No active membership");
    const actions = document.createElement("div"); actions.className = "admin-account-actions";
    const details = document.createElement("button"); details.type="button"; details.className="outline-btn"; details.textContent="View details"; details.addEventListener("click",()=>showAdminAccountDetails(account.uid));
    const plan = document.createElement("select"); plan.setAttribute("aria-label","Membership plan for "+(account.email||account.uid));
    [["Basic","Basic · ₹50 / 30 days"],["Pro","Pro · ₹149 / 90 days"],["Premium","Premium · ₹299 / 180 days"]].forEach(([value,label])=>{const option=document.createElement("option");option.value=value;option.textContent=label;plan.appendChild(option);});
    const grant = document.createElement("button"); grant.type="button"; grant.className="primary-btn"; grant.textContent="Grant plan";
    grant.addEventListener("click",async()=>{if(!confirm("Grant "+plan.value+" membership to "+(account.email||account.uid)+"?"))return;grant.disabled=true;try{const result=await window.ZENVORA_ADMIN_ACCOUNTS.grant(account.uid,plan.value);alert(plan.value+" activated until "+adminDate(result.expiresAt));await loadAdminAccounts();}catch(error){alert(error.message||"Could not grant membership.");}finally{grant.disabled=false;}});
    const revoke = document.createElement("button"); revoke.type="button"; revoke.className="outline-btn"; revoke.textContent="Revoke";
    revoke.addEventListener("click",async()=>{if(!confirm("Revoke this member's active access?"))return;revoke.disabled=true;try{await window.ZENVORA_ADMIN_ACCOUNTS.revoke(account.uid);alert("Membership access revoked.");await loadAdminAccounts();}catch(error){alert(error.message||"Could not revoke membership.");}finally{revoke.disabled=false;}});
    actions.append(details,plan,grant,revoke); row.append(title,meta,status,actions); table.appendChild(row);
  });
  host.appendChild(table);
}
function showAdminAccountDetails(uid) {
  const account = adminAccountCache.find(item=>item.uid===uid); const panel=document.getElementById("adminAccountDetails");
  if(!account||!panel)return;
  panel.classList.remove("hidden"); panel.replaceChildren();
  const heading=document.createElement("h3");heading.textContent="Account details";
  const lines=[
    ["Name",account.displayName],["Email",account.email],["UID",account.uid],
    ["Created",adminDate(account.createdAt)],["Last login",adminDate(account.lastLoginAt)],
    ["Workspace status",account.workspaceStatus],["Learning progress",JSON.stringify(account.progress||{})],
    ["Membership",account.subscription?.plan||"None"],["Membership status",account.subscription?.status||"None"],
    ["Valid until",adminDate(account.subscription?.expiresAt)]
  ];
  panel.appendChild(heading);
  lines.forEach(([label,value])=>{const p=document.createElement("p");p.textContent=label+": "+(value===undefined||value===null||value===""?"—":String(value));panel.appendChild(p);});
  const history=document.createElement("h4");history.textContent="Payment history";panel.appendChild(history);
  if(!account.payments.length){const p=document.createElement("p");p.textContent="No payment requests recorded.";panel.appendChild(p);}
  account.payments.forEach(payment=>{const p=document.createElement("p");p.textContent=payment.plan+" · ₹"+payment.amount+" · "+payment.status+" · "+adminDate(payment.submittedAt)+(payment.utr?" · UTR "+payment.utr:"");panel.appendChild(p);});
}
async function loadAdminAccounts() {
  const host=document.getElementById("adminAccountsList"); if(!host)return;
  host.textContent="Loading accounts…";
  try{
    adminAccountCache=await window.ZENVORA_ADMIN_ACCOUNTS.list();
    const now=Date.now();
    const active=adminAccountCache.filter(a=>a.subscription?.status==="active"&&(a.subscription.expiresAt?.toMillis?.()||new Date(a.subscription.expiresAt||0).getTime())>now).length;
    const expired=adminAccountCache.filter(a=>a.subscription&&(a.subscription.status!=="active"||(a.subscription.expiresAt?.toMillis?.()||new Date(a.subscription.expiresAt||0).getTime())<=now)).length;
    const pending=adminAccountCache.reduce((sum,a)=>sum+a.payments.filter(p=>p.status==="pending").length,0);
    document.getElementById("adminTotalAccounts").textContent=adminAccountCache.length;
    document.getElementById("adminActiveMembers").textContent=active;
    document.getElementById("adminExpiredMembers").textContent=expired;
    document.getElementById("adminPendingPayments").textContent=pending;
    renderAdminAccounts();
  }catch(error){host.textContent="Could not load account data: "+(error.message||"Unknown error");}
}
document.getElementById("refreshAdminAccounts")?.addEventListener("click",loadAdminAccounts);
document.getElementById("adminAccountSearch")?.addEventListener("input",renderAdminAccounts);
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
    const outcome = await window.ZENVORA_PAYMENT_STORE.decide(request, approved);
    await loadPaymentQueue();
    if (approved && outcome && outcome.emailSent) {
      alert("Payment approved, subscription activated, and confirmation email sent to " + (request.email || "the learner") + ".");
    } else if (approved && outcome && !outcome.emailSent) {
      alert("Payment approved and subscription activated, but the email was not sent. " + (outcome.emailError || "Check the Resend email settings in Vercel."));
    }
  } catch (error) { alert(error.message || "Could not update payment."); }
}
document.getElementById("refreshPayments").addEventListener("click", loadPaymentQueue);
window.addEventListener("zenvora-user-ready", event => {
  window.ZENVORA_CURRENT_UID = event.detail && event.detail.uid;
  const isAdmin = Boolean((event.detail && event.detail.isAdmin) || window.ZENVORA_IS_ADMIN === true || (event.detail && event.detail.uid && event.detail.uid === window.ZENVORA_IS_ADMIN_UID));
  const roleBadge = document.getElementById("roleBadge");
  if (roleBadge) { roleBadge.textContent = isAdmin ? "ADMIN" : "MEMBER"; roleBadge.classList.remove("hidden"); roleBadge.classList.toggle("admin", isAdmin); }
  document.getElementById("paymentAdmin").classList.toggle("hidden", !isAdmin);
  document.getElementById("adminAccountManager")?.classList.toggle("hidden", !isAdmin);
  if (isAdmin) loadAdminAccounts();
  const adminLink = document.querySelector('[data-view="payments"]');
  if (adminLink) adminLink.querySelector(".nav-icon").textContent = isAdmin ? "₹" : "₹";
  if (isAdmin && !paymentsView.classList.contains("hidden")) loadPaymentQueue();
});

function refreshMembershipGate(){const v=location.hash.replace(/^#/,"");if(["academy","labs","play"].includes(v)&&!hasActiveSubscription())renderSubscriptionLock();}window.addEventListener("focus",refreshMembershipGate);document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshMembershipGate();});setInterval(refreshMembershipGate,60000);


/* First-time learner onboarding */
(function(){
 const overlay=document.getElementById("firstRunOnboarding");
 if(!overlay)return;
 const content=document.getElementById("onboardingContent"),label=document.getElementById("onboardingStepLabel"),next=document.getElementById("onboardingNext"),back=document.getElementById("onboardingBack");
 let step=0;
 const courseNames=["DaVinci Resolve video editing","CapCut PC + Mobile editing","KwaiCut mobile editing","JavaScript programming","Python programming","AI & Prompt Designing fundamentals"];
 function render(){
  label.textContent=["WELCOME · 01 / 03","WHAT'S INCLUDED · 02 / 03","CHOOSE YOUR PASS · 03 / 03"][step];
  back.style.visibility=step===0?"hidden":"visible";
  if(step===0){content.innerHTML='<div class="eyebrow">WELCOME TO ZENVORA V 2.0</div><h1 id="onboardingTitle">Your next chapter <em>starts here.</em></h1><p class="onboarding-lead">A fresh space to learn useful skills, turn ideas into projects and grow at your own pace.</p><div class="onboarding-feature-row"><span>✦ Learn</span><span>⌘ Create</span><span>↗ Evolve</span></div>';next.textContent="See what's included ↗";}
  else if(step===1){content.innerHTML='<div class="eyebrow">YOUR LEARNING ECOSYSTEM</div><h1 id="onboardingTitle">Everything you need to <em>get started.</em></h1><p class="onboarding-lead">Your membership includes access to the currently published learning library:</p><div class="onboarding-course-list">'+courseNames.map((n,i)=>'<div><span>0'+(i+1)+'</span><b>'+n+'</b></div>').join("")+'</div><div class="onboarding-includes"><span>Guided lessons</span><span>Practical assignments</span><span>Curated video resources</span><span>Zeno AI study guidance</span></div>';next.textContent="Choose your membership ↗";}
  else{content.innerHTML='<div class="eyebrow">PICK YOUR ACCESS PERIOD</div><h1 id="onboardingTitle">Start your <em>journey.</em></h1><p class="onboarding-lead">Choose a membership. Your access begins only after the admin verifies your payment.</p><div class="onboarding-plan-list"><button type="button" data-onboard-plan="Basic"><b>Basic</b><strong>₹50</strong><small>1 month · 30 days</small></button><button type="button" data-onboard-plan="Pro"><b>Pro</b><strong>₹149</strong><small>3 months · 90 days</small></button><button type="button" data-onboard-plan="Premium"><b>Premium</b><strong>₹299</strong><small>6 months · 180 days</small></button></div><p class="onboarding-note">All plans unlock the same currently published paid learning library. Only the access duration changes.</p>';next.textContent="Continue to payment ↗";
   content.querySelectorAll("[data-onboard-plan]").forEach(btn=>btn.addEventListener("click",()=>{content.querySelectorAll("[data-onboard-plan]").forEach(x=>x.classList.remove("selected"));btn.classList.add("selected");window.ZENVORA_ONBOARDING_PLAN=btn.dataset.onboardPlan;}));
  }
 }
 function open(){step=0;window.ZENVORA_ONBOARDING_PLAN=null;render();overlay.classList.remove("hidden");document.body.classList.add("onboarding-open");}
 function close(){overlay.classList.add("hidden");document.body.classList.remove("onboarding-open");}
 next.addEventListener("click",()=>{if(step<2){step++;render();return;}const plan=window.ZENVORA_ONBOARDING_PLAN;if(!plan){content.querySelector(".onboarding-note").textContent="Please select a membership plan to continue.";return;}close();navigateTo("payments");const button=document.querySelector('#paymentsView .payment-select[data-plan="'+plan+'"]');button?.click();});
 back.addEventListener("click",()=>{if(step>0){step--;render();}});
 window.ZENVORA_ONBOARDING={open,complete:close};
 window.addEventListener("zenvora-user-ready",event=>{if(event.detail?.isNewAccount&&!event.detail?.isAdmin)open();else close();});
})();
