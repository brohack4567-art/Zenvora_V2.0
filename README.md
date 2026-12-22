# ZENVORA V 2.0

Responsive learning ecosystem with Firebase Authentication and a Vercel serverless backend for Zeno AI, powered by Google Gemini.

## Firebase Authentication

The web app uses Firebase Authentication for:
- Email/password account creation and sign-in
- Google sign-in
- Password reset emails
- Sign-out and authenticated dashboard visibility

Enable **Email/Password** and **Google** providers in Firebase Console → Authentication → Sign-in method. Add these authorized domains under Authentication → Settings → Authorized domains:
- `zenvora-v20.web.app`
- `zenvora-v20.firebaseapp.com`
- `zenvorav20.vercel.app`

The Firebase browser configuration is public app configuration. Never add a Firebase Admin service-account private key or Gemini API key to frontend files.

## Deploy to Firebase Hosting

This repository is configured for Firebase project `zenvora-v20`.

1. Install Node.js, then install the Firebase CLI: `npm install -g firebase-tools`.
2. Run `firebase login`.
3. From the repository root, run `firebase use zenvora-v20`.
4. Run `firebase deploy --only hosting`.
5. Open `https://zenvora-v20.web.app`.

Firebase Hosting serves the static frontend. Zeno AI remains on Vercel at `https://zenvorav20.vercel.app`; the frontend calls that origin for `/api/chat`.

## Zeno AI backend

The Vercel project needs these environment variables:
- `GEMINI_API_KEY`: Google AI Studio API key (server-side only)
- `GEMINI_MODEL`: `gemini-helium` (optional)

The Vercel API permits browser requests from the Firebase Hosting domains configured in `api/chat.js`. Redeploy Vercel after changing backend files.

## Important security note

The login gate protects the frontend experience, but the current Gemini API endpoint does not yet verify Firebase ID tokens server-side. Do not treat this as a fully secured private API until Firebase Admin token verification is added using a server-side service account stored only in Vercel environment variables.

© Zenvora V 2.0
