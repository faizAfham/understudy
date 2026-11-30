# Understudy

**An assistant that runs on Gemini Nano on your device, calls the cloud only when it has to, and learns what many people ask, so help gets faster, cheaper and more local the more people use it.**

Built for #BuildHybridAI 2026 with Firebase AI Logic hybrid inference. Platform: Web (Chrome extension).

## What it does
People get stuck on websites and paste screenshots into cloud chatbots. Understudy helps right on the page:

| Skill | What you see |
|---|---|
| **Show me where** | Ask "download my e-ticket" and a pointer walks you to each button, step by step. |
| **Fix this** | Select an error message; get a plain explanation and the pointer on the fix. |

Ask by typing or by voice: press 🎤 (push-to-talk; it never listens on its own), and answers are spoken aloud. Every answer carries a badge saying where it ran (`On device · 180 ms · free` or `Cloud · 2 private items hidden`). A meter shows today's on-device share.

## How the hybrid routing works
1. **Task key (on device).** Gemini Nano maps the request to a known task on the site, for example `raileasy · download-e-ticket`.
2. **Shared recipe? (on device).** If the task has been learned, Nano matches each step to a button on the live page. Three parallel Nano runs must agree, or the step goes to the cloud.
3. **Otherwise the cloud plans**, but first private items are hidden **on the device**:
   - pattern rules for PAN, Aadhaar, cards, phone, email, IFSC, account numbers and OTPs;
   - then Nano finds names and addresses.

   The person sees exactly what will be sent before anything leaves, and real values are restored on the device afterwards.
4. **Learning by demand.** Firestore counts distinct people per task. Once 3 people need the same task, the cloud's steps are saved as a shared recipe (labels only, never values). After 3 successes it is *verified* and runs without confirmation. A failure puts it on *probation* and the cloud re-plans.

The idea follows published work on cutting large-model calls with teacher-student caching ([OCaTS, EMNLP 2023](https://arxiv.org/abs/2310.13395)) and in-context examples from bigger models ([IC-Cache](https://arxiv.org/abs/2501.12689)). Understudy brings it onto the device, adds learning by demand, and shares what one person teaches with everyone.

## Firebase AI Logic usage (runtime, `src/engine.js`)
| Mode | Used for |
|---|---|
| `InferenceMode.ONLY_ON_DEVICE` | Hiding private items, task keys, step matching. Never falls back to the cloud. |
| `InferenceMode.ONLY_IN_CLOUD` | Planning new tasks and hard errors, after hiding private items |
| `response.inferenceSource` | Drives every badge and the meter |
| Structured output | `responseConstraint` on device, `responseJsonSchema` in the cloud |

Other Firebase products:
- **App Check** (enforced on Firestore; every AI Logic request carries a token)
- **Firestore** (recipes, demand, events)
- **Remote Config** (thresholds)
- **Authentication** (anonymous, when enabled; otherwise a device-held person id)
- **Hosting** (demo site)

## Run it
1. Install Chrome 139 or later. Enable `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` and restart.
2. Run `npm install`, then `cp src/config.local.example.js src/config.local.js`.
3. Put an App Check debug token, registered in your Firebase project, into `src/config.local.js`.
4. Run `npm run build`.
5. Open `chrome://extensions`, turn on Developer mode, click **Load unpacked** and choose `dist/`.
6. Open the demo site and press **Alt+U**. Try "Download my e-ticket", or open "Pending payments" and use **Fix this**.

Without Gemini Nano, everything still works through the cloud. Private items are then hidden by pattern rules only, and the panel says so.

Firestore rules live in `firestore.rules`. Run the self-check for the private-item rules with `node test/privacy.test.mjs`.

## Next steps (roadmap)
1. **Anywhere on the PC.** "Explain this" for any app on screen. The person grants screen capture once; Gemini Nano reads the screenshot on the device (Nano accepts image input), and the cloud is used only with consent.
2. **Anywhere on the phone.** An Android app on Firebase AI Logic (Gemini Nano on supported phones), with an overlay button, screen understanding and the same shared recipe bank.
3. **Indian languages for elderly and first-time users.** Hindi, Bengali, Marathi, Tamil, Telugu, Kannada, Gujarati, Malayalam and Punjabi, with voice in and voice out.
   - Translation happens on the device where possible; the cloud handles languages Nano can't speak yet.
   - Recipes are language-independent, so one person's lesson helps everyone, in any language.
4. **Push-to-talk stays the default.** It never listens unless you press the button. A wake phrase would only ever be an opt-in.

## Honest limits
- Learning counts are client-reported, so one person could pose as several (a real sign-in fixes this).
- On-device private-item detection can miss things, which is why pattern rules run first and you see a preview before every send.
- Speech-to-text uses Chrome's speech service; only the AI answers follow the device/cloud routing.
- The demo site "RailEasy" is fictional.

All code was written during the contest period (from Nov 11, 2026). License: Apache-2.0.
