const navLinks = document.querySelectorAll("[data-view]");
const homeView = document.getElementById("homeView");
const genericView = document.getElementById("genericView");
const crumbName = document.getElementById("crumbName");
const titles = {
  home:["Overview","Your learning space","Make your next move count.","⌂"],
  academy:["Academy","Courses, lessons and learning paths","Your next skill starts here.","▤"],
  labs:["Labs","Practice, experiment and build","Turn ideas into real projects.","⌘"],
  play:["Zenvora Play","Challenges, XP and achievements","Make progress feel like play.","✧"],
  connect:["Connect","Community and collaboration","Better things happen together.","◎"],
  profile:["My Profile","Your skills, work and milestones","Your growth, all in one place.","♙"],
  saved:["Saved items","Your personal collection","Keep the good ideas close.","♡"]
};
function showView(view){
  const item = titles[view] || titles.home;
  const isHome = view === "home";
  homeView.classList.toggle("hidden",!isHome);
  genericView.classList.toggle("hidden",isHome);
  crumbName.textContent = item[0];
  document.getElementById("genericTitle").textContent = item[0];
  document.getElementById("genericSub").textContent = item[1];
  document.getElementById("genericHeading").textContent = item[2];
  document.getElementById("genericSymbol").textContent = item[3];
  navLinks.forEach(link=>link.classList.toggle("active",link.dataset.view===view));
  document.getElementById("sidebar").classList.remove("open");
  window.scrollTo({top:0,behavior:"smooth"});
}
navLinks.forEach(link=>link.addEventListener("click",event=>{
  event.preventDefault();
  const view = link.dataset.view;
  history.replaceState(null,"","#"+view);
  showView(view);
}));
document.getElementById("menuBtn").addEventListener("click",()=>document.getElementById("sidebar").classList.toggle("open"));
document.getElementById("videoDetails").addEventListener("click",()=>showView("academy"));
const date = new Date();
document.getElementById("todayDate").textContent = date.toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short"});
const initial = location.hash.replace("#","") || "home";
showView(titles[initial] ? initial : "home");