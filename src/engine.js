// Firebase wiring + one helper to ask Nano / the cloud with a JSON schema.
import { initializeApp } from 'firebase/app';
import { initializeAppCheck, CustomProvider } from 'firebase/app-check';
import { getAuth, signInAnonymously, signOut } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getRemoteConfig, fetchAndActivate, getNumber, getString } from 'firebase/remote-config';
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from 'firebase/ai';
import { firebaseConfig } from './config.js';
import { DEBUG_TOKEN } from './config.local.js';

export const MODE = InferenceMode; // PREFER_ON_DEVICE | ONLY_ON_DEVICE | ONLY_IN_CLOUD | PREFER_IN_CLOUD

const DEFAULTS = { learn_threshold: 3, verify_threshold: 3, agree_runs: 3, max_elements: 60, cloud_model: 'gemini-3.5-flash-lite' };
export const settings = { ...DEFAULTS };

let app, ai, auth, db, localPerson;
export const getDb = () => db;
// Anonymous Firebase Auth when enabled; otherwise a random person id kept on this device.
export const uid = () => auth?.currentUser?.uid || localPerson;
async function person(fresh) {
  let { usPerson } = await chrome.storage.local.get('usPerson');
  if (!usPerson || fresh) { usPerson = 'p-' + crypto.randomUUID(); await chrome.storage.local.set({ usPerson }); }
  return usPerson;
}

// App Check in an extension: a debug token we generate once and the owner registers in the console.
export async function debugToken() {
  const { usDebugToken } = await chrome.storage.local.get('usDebugToken');
  if (usDebugToken) return usDebugToken;
  const t = DEBUG_TOKEN || crypto.randomUUID();
  await chrome.storage.local.set({ usDebugToken: t });
  return t;
}

export async function start() {
  app = initializeApp(firebaseConfig);
  self.FIREBASE_APPCHECK_DEBUG_TOKEN = await debugToken();
  // ponytail: debug-token App Check only (rules allow it); a real attestation provider is post-hackathon.
  initializeAppCheck(app, { provider: new CustomProvider({ getToken: async () => { throw new Error('debug token only'); } }), isTokenAutoRefreshEnabled: true });
  auth = getAuth(app);
  db = getFirestore(app);
  ai = getAI(app, { backend: new GoogleAIBackend() });
  try { await signInAnonymously(auth); } catch { localPerson = await person(false); }
  try {
    const rc = getRemoteConfig(app);
    rc.defaultConfig = DEFAULTS;
    rc.settings.minimumFetchIntervalMillis = 60_000;
    await fetchAndActivate(rc);
    for (const k of Object.keys(DEFAULTS)) settings[k] = typeof DEFAULTS[k] === 'number' ? getNumber(rc, k) || DEFAULTS[k] : getString(rc, k) || DEFAULTS[k];
  } catch { /* defaults apply */ }
}

// Demo helper: become a brand-new anonymous person (to show "3 people asked").
export async function newTestUser() {
  if (auth?.currentUser) { await signOut(auth); await signInAnonymously(auth); } else localPerson = await person(true);
  return uid();
}

export async function nanoStatus() {
  try { return typeof LanguageModel === 'undefined' ? 'unavailable' : await LanguageModel.availability(); }
  catch { return 'unavailable'; }
}
export async function downloadNano(onProgress) {
  const m = getGenerativeModel(ai, { mode: MODE.ONLY_ON_DEVICE });
  await m.initializeDeviceModel(onProgress);
}

// ask({mode, prompt, schema}) -> { data, source: 'device'|'cloud', ms }
export async function ask({ mode, prompt, schema, system }) {
  const model = getGenerativeModel(ai, {
    mode,
    inCloudParams: {
      model: settings.cloud_model,
      ...(system ? { systemInstruction: system } : {}),
      generationConfig: schema ? { responseMimeType: 'application/json', responseJsonSchema: schema, temperature: 0.2 } : { temperature: 0.2 },
    },
    onDeviceParams: {
      createOptions: {
        expectedInputs: [{ type: 'text', languages: ['en'] }],
        expectedOutputs: [{ type: 'text', languages: ['en'] }],
        ...(system ? { initialPrompts: [{ role: 'system', content: [{ type: 'text', value: system }] }] } : {}),
      },
      ...(schema ? { promptOptions: { responseConstraint: schema } } : {}),
    },
  });
  const t0 = performance.now();
  const res = await model.generateContent(prompt);
  const ms = Math.round(performance.now() - t0);
  const text = res.response.text();
  const source = res.response.inferenceSource === 'ON_DEVICE' ? 'device' : 'cloud';
  let data = text;
  if (schema) { try { data = JSON.parse(text); } catch { data = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } }
  return { data, source, ms };
}
