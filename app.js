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
    document.getElementById("genericCards").innerHTML = '<article class="panel"><span class="stat-icon orange">✧</span><h3>Discover</h3><p>Explore curated opportunities and learning paths.</p></article><article class="panel"><span class="stat-icon purple">⌘</span><h3>Create</h3><p>Practice your skills through hands-on experiences.</p></article><article class="panel"><span class="stat-icon green">↗</span><h3>Grow</h3><p>Track progress and celebrate every milestone.</p></article>';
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
navLinks.forEach(link => link.addEventListener("click", event => {
  event.preventDefault();
  const view = link.dataset.view;
  history.replaceState(null, "", "#" + view);
  showView(view);
}));
const menuBtn = document.getElementById("menuBtn");
const sidebar = document.getElementById("sidebar");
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


/* Payment Center: customer submissions and admin-only manual review */
let selectedPaymentPlan = null;
document.querySelectorAll(".payment-select").forEach(button => {
  button.addEventListener("click", () => {
    selectedPaymentPlan = { plan: button.dataset.plan, amount: Number(button.dataset.amount) };
    document.getElementById("paymentPlan").value = selectedPaymentPlan.plan;
    document.getElementById("paymentAmount").value = String(selectedPaymentPlan.amount);
    document.getElementById("paymentChoice").textContent = selectedPaymentPlan.plan + " — ₹" + selectedPaymentPlan.amount + " / month";
    document.getElementById("paymentStatus").textContent = "Now enter the UTR from your PhonePe receipt.";
    document.getElementById("paymentUtr").focus();
  });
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
      document.getElementById("paymentNote").value
    );
    status.textContent = "Submitted. Your payment is pending admin verification; your plan is not active yet.";
    document.getElementById("paymentForm").reset();
    selectedPaymentPlan = null;
    document.getElementById("paymentChoice").textContent = "Select a plan above";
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
      info.textContent = (request.email || request.uid) + " | UTR: " + request.utr + (request.note ? " | " + request.note : "");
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
  if (!confirm((approved ? "Approve" : "Reject") + " this payment? Verify the UTR in PhonePe first.")) return;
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
