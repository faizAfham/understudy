// Runs on every page: reads clickable elements, draws the pointer + hint, clicks after the user confirms.
(() => {
  if (window.__understudy) return;
  window.__understudy = true;

  const SEL = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=tab],[role=menuitem],[role=option],[onclick]';

  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const s = getComputedStyle(el);
    return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05;
  };

  const labelOf = (el) => {
    const byFor = el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
    const raw = el.getAttribute('aria-label') || (byFor && byFor.innerText) || el.innerText || el.getAttribute('placeholder')
      || el.getAttribute('title') || el.querySelector?.('img[alt]')?.alt || el.getAttribute('name') || (el.type === 'submit' ? el.value : '');
    return (raw || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  };

  function snapshot(max = 60) {
    document.querySelectorAll('[data-us-id]').forEach((e) => e.removeAttribute('data-us-id'));
    const els = [];
    const seen = new Set();
    // Elements in or near the viewport first, then the rest of the page.
    const all = [...document.querySelectorAll(SEL)].filter(visible)
      .map((el) => ({ el, d: Math.abs(el.getBoundingClientRect().top - innerHeight / 3) }))
      .sort((a, b) => a.d - b.d);
    for (const { el } of all) {
      if (els.length >= max) break;
      // Same-site only: never offer a link that leaves this site.
      if (el.tagName === 'A' && el.hostname && el.hostname !== location.hostname) continue;
      const label = labelOf(el);
      // Never read values; skip password, card and OTP fields entirely.
      if (!label || el.type === 'password' || /cc-|one-time-code/.test(el.autocomplete || '')) continue;
      const key = label + '|' + el.tagName;
      if (seen.has(key)) continue;
      seen.add(key);
      const id = 'e' + els.length;
      el.setAttribute('data-us-id', id);
      els.push({ id, label, role: el.getAttribute('role') || (el.tagName === 'A' ? 'link' : el.tagName.toLowerCase()) });
    }
    const errorText = [...document.querySelectorAll('[role=alert],[aria-live=assertive],.error,.alert,.alert-danger,.invalid-feedback,.text-danger,.toast')]
      .filter(visible).map((e) => e.innerText.trim()).filter(Boolean).join('\n').slice(0, 800);
    return {
      url: location.origin + location.pathname,
      domain: location.hostname.replace(/^www\./, ''),
      title: document.title.slice(0, 120),
      elements: els,
      errorText,
      selection: String(getSelection() || '').trim().slice(0, 800),
    };
  }

  // ---- Pointer overlay (shadow DOM so page CSS can't break it) ----
  let host, root, cursor, ring, tip, last = { x: innerWidth - 80, y: 80 };
  function ensureOverlay() {
    if (host) return;
    host = document.createElement('div');
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647';
    root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>
      .ring{position:fixed;border:3px solid #4f5bd5;border-radius:10px;box-shadow:0 0 0 6px rgba(79,91,213,.18);transition:all .45s cubic-bezier(.2,.8,.2,1);opacity:0}
      .cur{position:fixed;width:34px;height:34px;transition:transform .7s cubic-bezier(.2,.8,.2,1);filter:drop-shadow(0 3px 6px rgba(0,0,0,.35))}
      .tip{position:fixed;max-width:300px;background:#16202e;color:#fff;font:500 13px/1.4 system-ui,sans-serif;padding:9px 12px;border-radius:10px;transition:all .45s;opacity:0}
      .b{display:inline-block;margin-top:6px;font:600 11px/1 system-ui;padding:4px 7px;border-radius:999px}
      .dev{background:#d7f5e8;color:#0d6b4c}.cloud{background:#e4e7ff;color:#3742b8}
      @keyframes p{0%,100%{box-shadow:0 0 0 6px rgba(79,91,213,.18)}50%{box-shadow:0 0 0 12px rgba(79,91,213,.05)}}
      .ring.on{opacity:1;animation:p 1.4s infinite}
      @media (prefers-reduced-motion:reduce){.ring,.cur,.tip{transition:none}.ring.on{animation:none}}
    </style>
    <div class="ring"></div>
    <svg class="cur" viewBox="0 0 24 24"><path d="M4 2l16 9-7 2-3 7z" fill="#4f5bd5" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>
    <div class="tip"></div>`;
    ring = root.querySelector('.ring'); cursor = root.querySelector('.cur'); tip = root.querySelector('.tip');
    cursor.style.transform = `translate(${last.x}px,${last.y}px)`;
    document.documentElement.appendChild(host);
  }

  function point(id, hint, badge, source) {
    const el = document.querySelector(`[data-us-id="${id}"]`);
    if (!el) return false;
    ensureOverlay();
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    setTimeout(() => {
      const r = el.getBoundingClientRect();
      const x = r.left + Math.min(r.width / 2, 40), y = r.top + r.height / 2;
      cursor.style.transform = `translate(${x}px,${y}px)`;
      last = { x, y };
      Object.assign(ring.style, { left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
      ring.classList.add('on');
      tip.innerHTML = '';
      const t = document.createElement('div'); t.textContent = hint || '';
      const b = document.createElement('span'); b.className = 'b ' + (source === 'device' ? 'dev' : 'cloud'); b.textContent = badge || '';
      tip.append(t, b);
      const below = r.bottom + 70 < innerHeight;
      Object.assign(tip.style, { left: Math.max(8, Math.min(r.left, innerWidth - 320)) + 'px', top: (below ? r.bottom + 14 : r.top - 74) + 'px', opacity: 1 });
    }, 350);
    return true;
  }

  function clear() { if (!host) return; ring.classList.remove('on'); tip.style.opacity = 0; }

  function click(id) {
    const el = document.querySelector(`[data-us-id="${id}"]`);
    if (!el) return false;
    clear();
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') el.focus();
    else el.click();
    return true;
  }

  chrome.runtime.onMessage.addListener((msg, _s, reply) => {
    if (msg.type === 'snapshot') reply(snapshot(msg.max));
    else if (msg.type === 'point') reply(point(msg.id, msg.hint, msg.badge, msg.source));
    else if (msg.type === 'click') reply(click(msg.id));
    else if (msg.type === 'clear') { clear(); reply(true); }
  });
})();
