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
function showView(view) {
  const item = titles[view] || titles.home;
  const isHome = view === "home";
  const isAI = view === "ai";
  homeView.classList.toggle("hidden", !isHome);
  genericView.classList.toggle("hidden", isHome || isAI);
  aiView.classList.toggle("hidden", !isAI);
  crumbName.textContent = item[0];
  document.getElementById("genericTitle").textContent = item[0];
  document.getElementById("genericSub").textContent = item[1];
  document.getElementById("genericHeading").textContent = item[2];
  document.getElementById("genericSymbol").textContent = item[3];
  navLinks.forEach(link => link.classList.toggle("active", link.dataset.view === view));
  document.getElementById("sidebar").classList.remove("open");
  window.scrollTo({ top: 0, behavior: "smooth" });
}
navLinks.forEach(link => link.addEventListener("click", event => {
  event.preventDefault();
  const view = link.dataset.view;
  history.replaceState(null, "", "#" + view);
  showView(view);
}));
document.getElementById("menuBtn").addEventListener("click", () => document.getElementById("sidebar").classList.toggle("open"));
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
    .replace(/\\r/g, "")
    .split(/[\\n;]+/)
    .map(line => line.replace(/^[-•\\s]+/, "").replace(/\\s+/g, " ").trim())
    .filter(Boolean);
  const unique = [];
  const seen = new Set();
  for (const line of lines) {
    const key = line.toLowerCase();
    if (!seen.has(key)) { seen.add(key); unique.push(line); }
  }
  let result = "";
  // Keep the newest facts first when the memory budget is reached.
  for (const line of unique.reverse()) {
    const next = result ? result + "\\n" + line : line;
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
    addMessage("assistant", "I couldn't load your saved chat yet. Check your connection and Firestore permissions, then refresh.");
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
  activeUserKey = null;
  resetZenoSession();
});

async function sendToZeno(message) {
  const clean = String(message || "").trim();
  if (!clean || isSending) return;
  const store = window.ZENVORA_CHAT_STORE;
  if (/^(remember:|याद रखना:|याद रखो:)/i.test(clean)) {
    const note = clean.replace(/^(remember:|याद रखना:|याद रखो:)\\s*/i, "").trim();
    if (!note) return;
    if (!store) { addMessage("assistant", "Your account memory is not ready. Please sign in again."); return; }
    try {
      personalMemory = compactMemory([personalMemory, note].filter(Boolean).join("\\n"));
      await store.saveMemory(personalMemory);
      await store.saveMessage("user", clean);
      await store.saveMessage("assistant", "I'll keep that in your Zenvora account memory.");
      addMessage("user", clean);
      addMessage("assistant", "I'll keep that in your Zenvora account memory.");
    } catch (error) {
      addMessage("assistant", "I couldn't save that memory. Please check your connection and try again.");
    }
    return;
  }
  addMessage("user", clean);
  chatInput.value = "";
  setBusy(true);
  const pending = addMessage("assistant", "Zeno is thinking…");
  pending.classList.add("is-thinking");
  try {
    if (!store) throw new Error("Your account storage is not ready. Refresh and sign in again.");
    const idToken = await window.ZENVORA_GET_ID_TOKEN?.();
    if (!idToken) throw new Error("Please sign in again to use Zeno.");
    await store.saveMessage("user", clean);
    const response = await fetch(`${window.ZENVORA_API_BASE || ""}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${idToken}` },
      body: JSON.stringify({ message: clean, previousInteractionId, memory: previousInteractionId ? "" : personalMemory })
    });
    const data = await response.json().catch(() => ({}));
    pending.remove();
    if (!response.ok) throw new Error(data.error || "Zeno could not respond. Please try again.");
    previousInteractionId = data.interactionId || previousInteractionId;
    await store.saveMessage("assistant", data.reply || "I couldn't create a response. Please try again.");
    await store.saveSession(previousInteractionId);
    if (data.memory && data.memory !== personalMemory) {
      personalMemory = String(data.memory).slice(0, 6000);
      await store.saveMemory(personalMemory);
    }
    addMessage("assistant", data.reply || "I couldn't create a response. Please try again.");
  } catch (error) {
    pending.remove();
    addMessage("assistant", error.message || "Connection error. Please check your deployment.");
  } finally {
    setBusy(false);
    chatInput.focus();
  }
}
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
