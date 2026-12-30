import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, GoogleAuthProvider, signInWithPopup, sendPasswordResetEmail, updateProfile, signOut } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { getAnalytics, isSupported } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-analytics.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp, collection, addDoc, query, orderBy, limit, getDocs, deleteDoc, where } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCejylAVKT6cZHP7N03Cr4CYA8YVrbhg0Q",
  authDomain: "zenvora-v20.firebaseapp.com",
  projectId: "zenvora-v20",
  storageBucket: "zenvora-v20.firebasestorage.app",
  messagingSenderId: "993198444614",
  appId: "1:993198444614:web:8f2a17f0ba62e189673a47",
  measurementId: "G-KY0W213HPG"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
isSupported().then(supported => { if (supported) getAnalytics(app); }).catch(() => {});

window.ZENVORA_API_BASE = "https://zenvorav20.vercel.app";

window.ZENVORA_GET_ID_TOKEN = () => auth.currentUser?.getIdToken() || Promise.resolve(null);
window.ZENVORA_GET_ADMIN_EMAIL = () => auth.currentUser?.email || "";

// Every Zeno record is stored below the authenticated user's own UID.
window.ZENVORA_IS_ADMIN_UID = "w5RwzvSXF1VQseWRScPwnwlPRCF3";
window.ZENVORA_SUBSCRIPTION_STORE = { async load(){ const user=auth.currentUser; if(!user)return null; const snap=await getDoc(doc(db,"subscriptions",user.uid)); if(!snap.exists())return null; return snap.data(); } };
window.ZENVORA_ADMIN_ACCOUNTS = {
  async list() {
    const user = auth.currentUser;
    if (!user || user.uid !== window.ZENVORA_IS_ADMIN_UID) throw new Error("Admin access required.");
    const [usersSnap, subsSnap, paymentsSnap] = await Promise.all([
      getDocs(collection(db, "users")),
      getDocs(collection(db, "subscriptions")),
      getDocs(query(collection(db, "paymentRequests"), orderBy("submittedAt", "desc"), limit(500)))
    ]);
    const subscriptions = new Map(subsSnap.docs.map(item => [item.id, item.data()]));
    const payments = paymentsSnap.docs.map(item => ({ id: item.id, ...item.data() }));
    return usersSnap.docs.map(item => {
      const data = item.data();
      return { uid: item.id, ...data, subscription: subscriptions.get(item.id) || null,
        payments: payments.filter(payment => payment.uid === item.id) };
    }).sort((a,b) => {
      const at = a.createdAt?.toMillis?.() || 0, bt = b.createdAt?.toMillis?.() || 0;
      return bt - at;
    });
  },
  async grant(uid, plan) {
    const user = auth.currentUser;
    if (!user || user.uid !== window.ZENVORA_IS_ADMIN_UID) throw new Error("Admin access required.");
    const plans = { Basic:{amount:50,days:30}, Pro:{amount:149,days:90}, Premium:{amount:299,days:180} };
    const selected = plans[plan];
    if (!selected || typeof uid !== "string" || !uid.trim() || uid === window.ZENVORA_IS_ADMIN_UID) throw new Error("Choose a valid member and plan.");
    const ref = doc(db, "subscriptions", uid);
    const current = await getDoc(ref);
    const currentData = current.exists() ? current.data() : {};
    const currentExpiry = currentData.expiresAt?.toDate?.() || (currentData.expiresAt ? new Date(currentData.expiresAt) : null);
    const starts = currentData.status === "active" && currentExpiry && currentExpiry > new Date() ? currentExpiry : new Date();
    const expiresAt = new Date(starts.getTime() + selected.days * 86400000);
    await setDoc(ref, { uid, plan, amount:selected.amount, status:"active", startsAt:serverTimestamp(),
      expiresAt, grantedBy:user.uid, grantType:"admin_manual", updatedAt:serverTimestamp() });
    await addDoc(collection(db,"adminMembershipLogs"), { uid, plan, amount:selected.amount,
      days:selected.days, action:"granted", adminUid:user.uid, createdAt:serverTimestamp() });
    return { plan, expiresAt };
  },
  async revoke(uid) {
    const user = auth.currentUser;
    if (!user || user.uid !== window.ZENVORA_IS_ADMIN_UID) throw new Error("Admin access required.");
    if (typeof uid !== "string" || !uid.trim() || uid === window.ZENVORA_IS_ADMIN_UID) throw new Error("Choose a valid member.");
    await setDoc(doc(db,"subscriptions",uid), { uid, status:"revoked", revokedAt:serverTimestamp(),
      revokedBy:user.uid, updatedAt:serverTimestamp() }, { merge:true });
    await addDoc(collection(db,"adminMembershipLogs"), { uid, action:"revoked", adminUid:user.uid, createdAt:serverTimestamp() });
  }
};
window.ZENVORA_PAYMENT_STORE = {
  async submit(plan, amount, utr, note, phone) {
    const user = auth.currentUser;
    if (!user) throw new Error("Please sign in again.");
    const allowed = { Basic: 50, Pro: 149, Premium: 299 }; if (allowed[plan] !== Number(amount)) throw new Error("Invalid plan or payment amount.");
    const cleanUtr = String(utr || "").trim();
    const cleanPhone = String(phone || "").replace(/\D/g, "");
    if (!/^[0-9]{10}$/.test(cleanPhone)) throw new Error("Enter a valid 10-digit mobile number.");
    if (cleanUtr && (cleanUtr.length < 8 || cleanUtr.length > 40)) throw new Error("If provided, the UTR must be 8–40 characters.");
    return addDoc(collection(db, "paymentRequests"), {
      uid: user.uid, email: user.email || "", plan: String(plan), amount: Number(amount),
      utr: cleanUtr, phone: cleanPhone, upiId: "8058099786@ibl", paymentMethod: "upi_intent", note: String(note || "").slice(0, 160), status: "pending",
      submittedAt: serverTimestamp()
    });
  },
  async list() {
    const user = auth.currentUser;
    if (!user || user.uid !== window.ZENVORA_IS_ADMIN_UID) throw new Error("Admin access required.");
    const snap = await getDocs(query(collection(db, "paymentRequests"), orderBy("submittedAt", "desc"), limit(100)));
    return snap.docs.map(item => ({ id: item.id, ...item.data() }));
  },
  async decide(request, approved) {
    const user = auth.currentUser;
    if (!user || user.uid !== window.ZENVORA_IS_ADMIN_UID) throw new Error("Admin access required.");
    const status = approved ? "approved" : "rejected";
    await setDoc(doc(db, "paymentRequests", request.id), {
      status, reviewedAt: serverTimestamp(), reviewedBy: user.uid
    }, { merge: true });
    if (approved) {
      const days = { Basic: 30, Pro: 90, Premium: 180 }[request.plan];
      const expected = { Basic: 50, Pro: 149, Premium: 299 }[request.plan];
      if (!days || request.amount !== expected) throw new Error("Plan details do not match the approved payment.");
      const duration = days * 24 * 60 * 60 * 1000;
      const expiresAt = new Date(Date.now() + duration);
      await setDoc(doc(db, "subscriptions", request.uid), {
        uid: request.uid, plan: request.plan, amount: request.amount,
        status: "active", startsAt: serverTimestamp(), expiresAt,
        paymentRequestId: request.id, updatedAt: serverTimestamp()
      });
      // Send the approval email only after the subscription has been activated.
      try {
        const idToken = await user.getIdToken();
        const response = await fetch(window.ZENVORA_API_BASE + "/api/payment-email", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": "Bearer " + idToken },
          body: JSON.stringify({
            email: request.email, plan: request.plan, amount: request.amount,
            days, expiresAt: expiresAt.toISOString(), paymentRequestId: request.id
          })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Email provider could not send the confirmation.");
        return { emailSent: true };
      } catch (emailError) {
        console.error("Zenvora approval email failed:", emailError);
        return { emailSent: false, emailError: emailError.message || "Email sending failed." };
      }
    }
    return { emailSent: false };
  }
};



window.ZENVORA_CHAT_STORE = {
  async load() {
    const user = auth.currentUser;
    if (!user) throw new Error("Please sign in again.");
    let stage = "messages";
    try {
      const base = collection(db, "users", user.uid, "zeno", "messages", "items");
      const snapshot = await getDocs(base);
      const messages = snapshot.docs
        .map(item => ({ id: item.id, ...item.data() }))
        .sort((a, b) => {
          const millis = value => value && typeof value.toMillis === "function" ? value.toMillis() : 0;
          return millis(a.createdAt) - millis(b.createdAt);
        })
        .slice(-200);
      stage = "session";
      const sessionSnap = await getDoc(doc(db, "users", user.uid, "zeno", "session"));
      stage = "memory";
      const memorySnap = await getDoc(doc(db, "users", user.uid, "zeno", "memory"));
      return {
        messages,
        interactionId: sessionSnap.exists() ? sessionSnap.data().interactionId || null : null,
        model: sessionSnap.exists() ? sessionSnap.data().model || (sessionSnap.data().interactionId ? "gemini-helium" : null) : null,
        memory: memorySnap.exists() ? memorySnap.data().summary || "" : ""
      };
    } catch (error) {
      const detail = error && error.message ? String(error.message) : "Unknown Firestore error";
      const wrapped = new Error("Firestore " + stage + " read failed: " + detail);
      wrapped.code = error && error.code ? error.code : "unknown";
      throw wrapped;
    }
  },  async saveMessage(role, text) {
    const user = auth.currentUser;
    if (!user) return;
    await addDoc(collection(db, "users", user.uid, "zeno", "messages", "items"), {
      role, text, createdAt: serverTimestamp()
    });
  },
  async saveSession(interactionId, model) {
    const user = auth.currentUser;
    if (!user) return;
    await setDoc(doc(db, "users", user.uid, "zeno", "session"), {
      interactionId: interactionId || null, model: model || null, updatedAt: serverTimestamp()
    }, { merge: true });
  },
  async saveMemory(summary) {
    const user = auth.currentUser;
    if (!user) return;
    await setDoc(doc(db, "users", user.uid, "zeno", "memory"), {
      summary: String(summary || "").slice(0, 6000), updatedAt: serverTimestamp()
    }, { merge: true });
  },
  async clearHistory() {
    const user = auth.currentUser;
    if (!user) return;
    const snapshot = await getDocs(collection(db, "users", user.uid, "zeno", "messages", "items"));
    await Promise.all(snapshot.docs.map(item => deleteDoc(item.ref)));
    await setDoc(doc(db, "users", user.uid, "zeno", "session"), {
      interactionId: null, model: null, updatedAt: serverTimestamp()
    }, { merge: true });
  }
};

const gate = document.getElementById("authGate");
const shell = document.getElementById("appShell");
const form = document.getElementById("authForm");
const nameField = document.getElementById("nameField");
const nameInput = document.getElementById("authName");
const emailInput = document.getElementById("authEmail");
const passwordInput = document.getElementById("authPassword");
const submit = document.getElementById("authSubmit");
const title = document.getElementById("authTitle");
const subtitle = document.getElementById("authSubtitle");
const message = document.getElementById("authMessage");
const switchButton = document.getElementById("authSwitch");
const switchText = document.getElementById("authSwitchText");
const forgot = document.getElementById("forgotPassword");
let mode = "signup";

async function initializeUserWorkspace(user) {
  const userRef = doc(db, "users", user.uid);
  const zenoSessionRef = doc(db, "users", user.uid, "zeno", "session");
  const zenoMemoryRef = doc(db, "users", user.uid, "zeno", "memory");
  const snapshot = await getDoc(userRef);
  const isNewWorkspace = !snapshot.exists();

  if (isNewWorkspace) {
    // A new UID always receives a clean, independent workspace.
    await setDoc(userRef, {
      uid: user.uid,
      schemaVersion: 2,
      workspaceStatus: "fresh",
      onboardingCompleted: false,
      displayName: user.displayName || user.email?.split("@")[0] || "Zenvora Learner",
      email: user.email || "",
      photoURL: user.photoURL || "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      settings: { theme: "system", notifications: true },
      progress: { coursesCompleted: 0, xp: 0, streak: 0, lessonsCompleted: 0 },
      savedItems: []
    });
    await Promise.all([
      setDoc(zenoSessionRef, { interactionId: null, updatedAt: serverTimestamp() }),
      setDoc(zenoMemoryRef, { summary: "", updatedAt: serverTimestamp() })
    ]);
  } else {
    await setDoc(userRef, {
      schemaVersion: 2,
      displayName: user.displayName || user.email?.split("@")[0] || "Zenvora Learner",
      email: user.email || "",
      photoURL: user.photoURL || "",
      lastLoginAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }, { merge: true });
    // Backfill only missing defaults; never overwrite an existing learner's data.
    const [sessionSnapshot, memorySnapshot] = await Promise.all([
      getDoc(zenoSessionRef),
      getDoc(zenoMemoryRef)
    ]);
    const defaults = [];
    if (!sessionSnapshot.exists()) defaults.push(setDoc(zenoSessionRef, { interactionId: null, updatedAt: serverTimestamp() }));
    if (!memorySnapshot.exists()) defaults.push(setDoc(zenoMemoryRef, { summary: "", updatedAt: serverTimestamp() }));
    if (defaults.length) await Promise.all(defaults);
  }
  return isNewWorkspace;
}

window.ZENVORA_COMPLETE_ONBOARDING = async () => {
  const user = auth.currentUser;
  if (!user) throw new Error("Please sign in again.");
  await setDoc(doc(db, "users", user.uid), { onboardingCompleted: true, workspaceStatus: "ready", updatedAt: serverTimestamp() }, { merge: true });
};

function showMessage(text, success = false) {
  message.textContent = text;
  message.classList.toggle("success", success);
}
const authCard = document.querySelector(".auth-card");
function setMode(next) {
  authCard.classList.remove("auth-mode-changing");
  void authCard.offsetWidth;
  authCard.classList.add("auth-mode-changing");
  mode = next;
  const signup = mode === "signup";
  title.innerHTML = signup ? 'Create your <em>account.</em>' : 'Welcome <em>back.</em>';
  subtitle.textContent = signup ? "Create an account to start your Zenvora journey." : "Sign in to continue your Zenvora journey.";
  nameField.classList.toggle("hidden", !signup);
  nameInput.required = signup;
  passwordInput.autocomplete = signup ? "new-password" : "current-password";
  submit.textContent = signup ? "Create account" : "Sign in";
  switchText.textContent = signup ? "Already have an account?" : "New to Zenvora?";
  switchButton.textContent = signup ? "Sign in" : "Create account";
  forgot.classList.toggle("hidden", signup);
  showMessage("");
}
setMode("signup");
switchButton.addEventListener("click", () => setMode(mode === "login" ? "signup" : "login"));
form.addEventListener("submit", async event => {
  event.preventDefault();
  showMessage("");
  submit.disabled = true;
  submit.textContent = "Please wait…";
  try {
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    if (mode === "signup") {
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(credential.user, { displayName: nameInput.value.trim() });
    } else {
      await signInWithEmailAndPassword(auth, email, password);
    }
  } catch (error) {
    const errors = {
      "auth/email-already-in-use":"An account with this email already exists.",
      "auth/invalid-email":"Please enter a valid email address.",
      "auth/weak-password":"Use a password with at least 6 characters.",
      "auth/invalid-credential":"Email or password is incorrect.",
      "auth/user-not-found":"No account found. Create an account first.",
      "auth/too-many-requests":"Too many attempts. Please try again later.",
      "auth/operation-not-allowed":"Enable Email/Password sign-in in Firebase Authentication settings."
    };
    showMessage(errors[error.code] || error.message || "Authentication failed. Please try again.");
  } finally {
    submit.disabled = false;
    submit.textContent = mode === "signup" ? "Create account" : "Sign in";
  }
});
document.getElementById("googleSignIn").addEventListener("click", async () => {
  showMessage("");
  try { await signInWithPopup(auth, new GoogleAuthProvider()); }
  catch (error) {
    const text = error.code === "auth/operation-not-allowed" ? "Enable Google sign-in in Firebase Authentication settings." :
      error.code === "auth/popup-closed-by-user" ? "Google sign-in was cancelled." : (error.message || "Google sign-in failed.");
    showMessage(text);
  }
});
forgot.addEventListener("click", async () => {
  const email = emailInput.value.trim();
  if (!email) return showMessage("Enter your email address first.");
  try { await sendPasswordResetEmail(auth, email); showMessage("Password reset email sent. Check your inbox.", true); }
  catch (error) { showMessage(error.message || "Could not send reset email."); }
});
document.getElementById("logoutBtn").addEventListener("click", async () => {
  window.ZENVORA_RESET_SESSION?.();
  await signOut(auth);
});
onAuthStateChanged(auth, async user => {
  window.ZENVORA_RESET_SESSION?.();
  if (user) {
    let isNewWorkspace = false;
    try {
      isNewWorkspace = await initializeUserWorkspace(user);
    } catch (error) {
      console.error("Could not initialize the private user workspace:", error);
      const code = error && error.code ? String(error.code) : "unknown";
      const detail = error && error.message ? String(error.message).slice(0, 220) : "Unknown Firebase error";
      showMessage("Firebase profile error [" + code + "]: " + detail);
      shell.classList.add("hidden");
      gate.classList.remove("hidden");
      return;
    }
    window.ZENVORA_IS_ADMIN = user.uid === window.ZENVORA_IS_ADMIN_UID;
    if (window.ZENVORA_IS_ADMIN) {
      // Admin access is permanent and never depends on a paid subscription.
      window.ZENVORA_SUBSCRIPTION = { uid: user.uid, plan: "Admin", status: "active", adminBypass: true };
    } else {
      try { window.ZENVORA_SUBSCRIPTION = await window.ZENVORA_SUBSCRIPTION_STORE.load(); } catch (error) { console.error("Subscription read failed:", error); window.ZENVORA_SUBSCRIPTION = null; }
    }
    gate.classList.add("hidden");
    shell.classList.remove("hidden");
    const displayName = user.displayName || user.email?.split("@")[0] || "Zenvora Learner";
    const initial = displayName.trim().charAt(0).toUpperCase() || "Z";
    document.getElementById("sideUserName").textContent = displayName;
    document.getElementById("sideUserEmail").textContent = user.email || "Signed in";
    document.getElementById("sideAvatar").textContent = initial;
    document.getElementById("topAvatar").textContent = initial;
    window.dispatchEvent(new CustomEvent("zenvora-user-ready", { detail: { uid: user.uid, isAdmin: user.uid === window.ZENVORA_IS_ADMIN_UID, isNewAccount: isNewWorkspace } }));
  } else {
    window.ZENVORA_SUBSCRIPTION = null;
    window.ZENVORA_IS_ADMIN = false;
    window.dispatchEvent(new Event("zenvora-user-signed-out"));
    shell.classList.add("hidden");
    gate.classList.remove("hidden");
  }
});
