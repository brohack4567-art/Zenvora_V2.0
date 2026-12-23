const navLinks = document.querySelectorAll("[data-view]");
const homeView = document.getElementById("homeView");
const genericView = document.getElementById("genericView");
const aiView = document.getElementById("aiView");
const crumbName = document.getElementById("crumbName");
const titles = {
  home:["Overview","Your learning space","Make your next move count.","⌂"],
  academy:["Academy","Courses, lessons and learning paths","Your next skill starts here.","▤"],
  ai:["Zeno AI","Your personal AI learning companion","Ask better questions. Learn faster. Build confidence.","✦"],
  labs:["Labs","Practice, experiment and build","Turn ideas into real projects.","⌘"],
  play:["Zenvora Play","Challenges, XP and achievements","Make progress feel like play.","✧"],
  connect:["Connect","Community and collaboration","Better things happen together.","◎"],
  profile:["My Profile","Your skills, work and milestones","Your growth, all in one place.","♙"],
  saved:["Saved items","Your personal collection","Keep the good ideas close.","♡"]
};
function showView(view){
  const item = titles[view] || titles.home;
  const isHome = view === "home";
  const isAI = view === "ai";
  homeView.classList.toggle("hidden",!isHome);
  genericView.classList.toggle("hidden",isHome || isAI);
  aiView.classList.toggle("hidden",!isAI);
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

// Zeno AI Tutor — requests go to the Vercel serverless API. The Gemini key is never sent to the browser.
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const chatMessages = document.getElementById("chatMessages");
const sendBtn = document.getElementById("sendBtn");
let previousInteractionId = null;
let isSending = false;

function resetZenoSession() {
  previousInteractionId = null;
  isSending = false;
  chatMessages.innerHTML = '<div class="chat-message assistant"><div class="message-avatar">Z</div><div class="message-bubble"><p>Hi! I\'m Zeno. What would you like to learn today?</p></div></div>';
  chatInput.value = "";
  chatInput.disabled = false;
  sendBtn.disabled = false;
  sendBtn.textContent = "➤";
}
window.ZENVORA_RESET_SESSION = resetZenoSession;

function addMessage(role, text) {
  const row = document.createElement("div");
  row.className = "chat-message " + role;
  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = role === "assistant" ? "Z" : "G";
  const bubble = document.createElement("div");
  bubble.className = "message-bubble";
  const content = document.createElement("p");
  content.textContent = text;
  bubble.appendChild(content);
  row.append(avatar,bubble);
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
async function sendToZeno(message) {
  const clean = message.trim();
  if (!clean || isSending) return;
  addMessage("user",clean);
  chatInput.value = "";
  setBusy(true);
  const pending = addMessage("assistant","Zeno is thinking…");
  pending.classList.add("is-thinking");
  try {
    const idToken = await window.ZENVORA_GET_ID_TOKEN?.();
    if (!idToken) throw new Error("Please sign in again to use Zeno.");
    const response = await fetch(`${window.ZENVORA_API_BASE || ""}/api/chat`, {
      method:"POST",
      headers:{"Content-Type":"application/json","Authorization":`Bearer ${idToken}`},
      body:JSON.stringify({message:clean,previousInteractionId})
    });
    const data = await response.json().catch(()=>({}));
    pending.remove();
    if (!response.ok) throw new Error(data.error || "Zeno could not respond. Please try again.");
    previousInteractionId = data.interactionId || previousInteractionId;
    addMessage("assistant",data.reply || "I couldn't create a response. Please try again.");
  } catch (error) {
    pending.remove();
    addMessage("assistant",error.message || "Connection error. Please check that this project is deployed on Vercel.");
  } finally {
    setBusy(false);
    chatInput.focus();
  }
}
chatForm.addEventListener("submit",event=>{
  event.preventDefault();
  sendToZeno(chatInput.value);
});
document.querySelectorAll("[data-prompt]").forEach(button=>{
  button.addEventListener("click",()=>sendToZeno(button.dataset.prompt));
});
chatInput.addEventListener("keydown",event=>{
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    chatForm.requestSubmit();
  }
});
const initial = location.hash.replace("#","") || "home";
showView(titles[initial] ? initial : "home");
