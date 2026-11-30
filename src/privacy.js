// Hide private items on the device before anything goes to the cloud.
// Layer 1: pattern rules (always). Layer 2: Nano, on-device only (never falls back to cloud).

const luhn = (digits) => {
  let sum = 0, alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = +digits[i];
    if (alt) { d *= 2; if (d > 9) d -= 9; }
    sum += d; alt = !alt;
  }
  return sum % 10 === 0;
};

// Order matters: specific shapes first, generic long numbers last.
const RULES = [
  ['EMAIL', /[\w.+-]+@[\w-]+\.[\w.-]+/g],
  ['CARD', /\b(?:\d[ -]?){13,19}\b/g, (m) => luhn(m.replace(/\D/g, ''))],
  ['AADHAAR', /\b[2-9]\d{3}\s?\d{4}\s?\d{4}\b/g],
  ['PAN', /\b[A-Z]{5}\d{4}[A-Z]\b/g],
  ['IFSC', /\b[A-Z]{4}0[A-Z0-9]{6}\b/g],
  ['PHONE', /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g],
  ['OTP', /\b(?:otp|one[- ]time (?:password|code)|verification code)\D{0,12}\d{4,8}\b/gi],
  ['ACCOUNT', /\b\d{9,18}\b/g],
];

export function hideByRules(text, map = new Map(), counts = {}) {
  let out = text;
  for (const [type, re, check] of RULES) {
    out = out.replace(re, (m) => {
      if (/^\[[A-Z]+_\d+\]$/.test(m) || (check && !check(m))) return m;
      for (const [ph, v] of map) if (v === m) return ph;
      counts[type] = (counts[type] || 0) + 1;
      const ph = `[${type}_${counts[type]}]`;
      map.set(ph, m);
      return ph;
    });
  }
  return { text: out, map, counts };
}

const NANO_SCHEMA = {
  type: 'object',
  properties: { items: { type: 'array', items: { type: 'object', properties: { text: { type: 'string' }, type: { type: 'string', enum: ['NAME', 'ADDRESS', 'HEALTH', 'MONEY', 'OTHER'] } }, required: ['text', 'type'] } } },
  required: ['items'],
};

// hide(text, ask, MODE) -> { text, map, hidden, rulesOnly }
export async function hide(text, ask, MODE) {
  const { text: ruled, map, counts } = hideByRules(text);
  let out = ruled, rulesOnly = false;
  try {
    const { data } = await ask({
      mode: MODE.ONLY_ON_DEVICE,
      schema: NANO_SCHEMA,
      prompt: `List every piece of personal information in the text below that identifies a real person: full names of people, home addresses, health conditions, salaries or balances. Copy each item exactly as written. Ignore placeholders in square brackets, button names and website names.\n\nTEXT:\n${ruled.slice(0, 6000)}`,
    });
    for (const it of data.items || []) {
      const v = (it.text || '').trim();
      if (v.length < 3 || /^\[[A-Z]+_\d+\]$/.test(v) || !out.includes(v)) continue;
      counts[it.type] = (counts[it.type] || 0) + 1;
      const ph = `[${it.type}_${counts[it.type]}]`;
      map.set(ph, v);
      out = out.split(v).join(ph);
    }
  } catch { rulesOnly = true; } // Nano unavailable: rules alone, never the cloud.
  return { text: out, map, hidden: map.size, rulesOnly };
}

export function restore(text, map) {
  let out = text || '';
  for (const [ph, v] of map) out = out.split(ph).join(v);
  return out;
}
