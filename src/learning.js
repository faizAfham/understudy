// Shared learning in Firestore: task keys per site, demand counters, recipes, events.
import { doc, getDoc, setDoc, updateDoc, arrayUnion, addDoc, collection, serverTimestamp, runTransaction, getDocs, query, where, limit } from 'firebase/firestore';
import { getDb, uid, settings } from './engine.js';

const rid = (domain, key) => `${domain}__${key}`.replace(/[\/.#$\[\]]/g, '_');

export async function knownKeys(domain) {
  const s = await getDoc(doc(getDb(), 'domains', rid(domain, 'keys')));
  return s.exists() ? s.data().keys || [] : [];
}
export async function addKey(domain, key, title) {
  await setDoc(doc(getDb(), 'domains', rid(domain, 'keys')), { domain, keys: arrayUnion({ key, title }) }, { merge: true });
}

// Counts distinct people (anonymous uids) asking for the same task; returns the count.
export async function recordDemand(domain, key) {
  const ref = doc(getDb(), 'demand', rid(domain, key));
  await setDoc(ref, { domain, key, users: arrayUnion(uid()) }, { merge: true });
  return ((await getDoc(ref)).data().users || []).length;
}

// Personal recipes live on this device only.
async function localRecipe(domain, key) {
  const { usLocal = {} } = await chrome.storage.local.get('usLocal');
  return usLocal[rid(domain, key)] || null;
}
export async function saveLocal(domain, key, title, steps) {
  const { usLocal = {} } = await chrome.storage.local.get('usLocal');
  usLocal[rid(domain, key)] = { domain, key, title, steps, status: 'personal', helped: 0 };
  await chrome.storage.local.set({ usLocal });
}

export async function getRecipe(domain, key) {
  const s = await getDoc(doc(getDb(), 'recipes', rid(domain, key)));
  if (s.exists() && s.data().status !== 'probation') return { ...s.data(), shared: true };
  return localRecipe(domain, key);
}

export async function saveRecipe(domain, key, title, steps) {
  await setDoc(doc(getDb(), 'recipes', rid(domain, key)), {
    domain, key, title, status: 'unverified', helped: 1, successUsers: [uid()], updatedAt: serverTimestamp(),
    steps: steps.slice(0, 12).map((s) => ({ label: s.label.slice(0, 80), role: s.role.slice(0, 20), hint: (s.hint || '').slice(0, 160) })),
  });
}

// A success from a distinct person counts toward "verified".
export async function recipeSuccess(domain, key) {
  const ref = doc(getDb(), 'recipes', rid(domain, key));
  return runTransaction(getDb(), async (tx) => {
    const s = await tx.get(ref);
    if (!s.exists()) return null;
    const users = [...new Set([...(s.data().successUsers || []), uid()])];
    const status = users.length >= settings.verify_threshold ? 'verified' : 'unverified';
    tx.update(ref, { successUsers: users, status, helped: (s.data().helped || 0) + 1, updatedAt: serverTimestamp() });
    return { status, helped: (s.data().helped || 0) + 1 };
  });
}
export async function recipeFailed(domain, key) {
  await updateDoc(doc(getDb(), 'recipes', rid(domain, key)), { status: 'probation', updatedAt: serverTimestamp() }).catch(() => {});
}

export async function listRecipes(domain) {
  const s = await getDocs(query(collection(getDb(), 'recipes'), where('domain', '==', domain), limit(20)));
  return s.docs.map((d) => d.data());
}

export function logEvent(e) {
  addDoc(collection(getDb(), 'events'), { ...e, uid: uid(), ts: serverTimestamp() }).catch(() => {});
}
