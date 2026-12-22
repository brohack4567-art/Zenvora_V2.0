# ZENVORA V 2.0

A responsive learning ecosystem with a Vercel serverless backend for Zeno AI, powered by Google's Gemini API.

## Current UI
- Premium responsive dashboard with mobile navigation
- Academy, Labs, Play, Connect, Profile and Saved sections
- Course progress, weekly activity and XP widgets
- Zeno AI Tutor chat interface with quick prompts
- PWA manifest foundation

## Zeno AI features
Zeno is connected through a server-side Vercel Function. The starter tutor prompt supports:
- Concept explanations and doubt solving
- Step-by-step learning support
- Quiz creation
- Study-plan generation
- Coding explanations and debugging guidance
- Career exploration
- Q&A and summaries for text pasted into the chat

PDF upload, user accounts, saved chat history and document storage are not enabled in this first integration. Do not imply that Zeno can read an attachment unless its text is supplied to the chat.

## Deploy on Vercel

1. Import this GitHub repository into Vercel: https://github.com/brohack4567-art/Zenvora_V2.0
2. Select the `main` branch.
3. Framework preset: **Other**. Root directory: `./`. Build command: leave empty. Output directory: leave empty (the site is static HTML and the API functions live in `/api`).
4. In Vercel, open **Project Settings → Environment Variables** and add:

   | Name | Value |
   | --- | --- |
   | `GEMINI_API_KEY` | Your Google AI Studio API key |
   | `GEMINI_MODEL` | `gemini-helium` (optional; this is the default) |

5. Apply the variables to **Production**, **Preview**, and **Development** as needed.
6. Redeploy the project after saving the environment variables.

Get a Gemini API key from Google AI Studio: https://aistudio.google.com/apikey

## API endpoints

- `POST /api/chat` — body: `{"message":"Explain photosynthesis simply","previousInteractionId":null}`
- `GET /api/health` — reports service status, model and whether the API key is configured (never returns the key).

The browser calls only `/api/chat`. The secret `GEMINI_API_KEY` is read by the Vercel serverless function and is never exposed in frontend JavaScript. Never commit a real API key to GitHub, `.env.example`, or the browser.

## Local development

Install the Vercel CLI and run:

```bash
npm i -g vercel
vercel dev
```

Create a local `.env.local` file (do not commit it):

```env
GEMINI_API_KEY=your_google_ai_studio_api_key
GEMINI_MODEL=gemini-helium
```

## GitHub Pages note

GitHub Pages serves static files only; it cannot execute the `/api/*.js` serverless functions. Use Vercel for the full site + Zeno AI integration. The existing GitHub Pages workflow can remain for the static UI preview, but the AI chat will work only on the Vercel deployment.

## Video embed

The featured video area is a placeholder. Replace it with your own YouTube iframe embed or hosted lesson when ready.

© Zenvora V 2.0
