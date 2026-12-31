// ─────────────────────────────────────────────────────────────
// Sound system — original, synthesized with the Web Audio API.
// No audio files, no background music.
//
//  • ON by default. The header toggle turns it off and the choice is remembered
//    (localStorage "kh-sound"). A brief, subtle hint at the toggle tells visitors
//    they can turn it off. Browsers forbid audio before a user gesture, so
//    sound starts at the first click / tap / key press — nothing plays before.
//  • Everything is quiet: soft attacks, short decays, a master limiter
//    and a little synthetic room (convolution reverb) for "space".
//  • Cohesion: every sound draws pitches from one C-major-pentatonic
//    palette (A C D E G), so any sequence of sounds stays consonant.
//  • Guards: global rate limit, per-type cooldowns, voice cap, section
//    sounds debounced and only on active-section change.
// ─────────────────────────────────────────────────────────────

const KEY = "kh-sound";
const N = { A4: 440, C5: 523.25, D5: 587.33, E5: 659.25, G4: 392, G5: 783.99, A5: 880, B5: 987.77, C6: 1046.5, E6: 1318.5 };
const PENTA = [N.C5, N.D5, N.E5, N.G5, N.A5];

let ctx = null, master = null, verb = null, noiseBuf = null;
let enabled = false, pending = false, unlocked = false, voices = 0;   // pending = first visit, not answered yet
let introWanted = false, introDone = false, introCb = null;
let lastRoute = -1e9, lastAny = 0, lastHoverEl = null, lastMove = 0;
const last = {};            // per-sound cooldown timestamps
const listeners = new Set();

const store = {
  get() { try { const v = localStorage.getItem(KEY); return v === "on" || v === "off" ? v : null; } catch { return null; } }, // null = first visit
  set(on) { try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* private mode */ } },
};
const now = () => performance.now();

// ── Engine ─────────────────────────────────────────────────────
function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC({ latencyHint: "interactive" });

  const comp = ctx.createDynamicsCompressor(); // soft safety limiter
  comp.threshold.value = -18; comp.knee.value = 24; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.2;
  master = ctx.createGain(); master.gain.value = 0.9;
  master.connect(comp); comp.connect(ctx.destination);

  // Procedural "room": 0.9s of exponentially decaying stereo noise.
  const len = Math.floor(ctx.sampleRate * 0.9), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  const conv = ctx.createConvolver(); conv.buffer = ir;
  const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 400;
  verb = ctx.createGain(); verb.gain.value = 0.55;
  verb.connect(hp); hp.connect(conv); conv.connect(master);

  // One shared second of white noise for clicks and sweeps.
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  return ctx;
}

function running() { return enabled && ctx && ctx.state === "running"; }

/** Route a node to the dry bus and (optionally) the reverb send. */
function out(node, send = 0.25) {
  node.connect(master);
  if (send > 0) { const s = ctx.createGain(); s.gain.value = send; node.connect(s); s.connect(verb); }
}

function done(src) { voices++; src.onended = () => { voices--; }; }

/** A soft electronic tone: sine/triangle with a fast-attack, exponential decay. */
function tone({ type = "sine", f, to, t = 0, a = 0.004, d = 0.12, g = 0.04, send = 0.25, lp, detune = 0 }) {
  const t0 = ctx.currentTime + 0.004 + t;
  const o = ctx.createOscillator(), v = ctx.createGain();
  o.type = type; o.detune.value = detune;
  o.frequency.setValueAtTime(f, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + a + d);
  v.gain.setValueAtTime(0.0001, t0);
  v.gain.exponentialRampToValueAtTime(g, t0 + a);
  v.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
  let node = o;
  if (lp) { const fl = ctx.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = lp; o.connect(fl); node = fl; }
  node.connect(v); out(v, send);
  o.start(t0); o.stop(t0 + a + d + 0.05); done(o);
}

/** Filtered noise: a tick (short) or a sweep (f → to). */
function noise({ t = 0, d = 0.015, g = 0.04, f = 3500, to, q = 1.2, send = 0.1 }) {
  const t0 = ctx.currentTime + 0.004 + t;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const fl = ctx.createBiquadFilter(); fl.type = "bandpass"; fl.Q.value = q;
  fl.frequency.setValueAtTime(f, t0);
  if (to) fl.frequency.exponentialRampToValueAtTime(to, t0 + d);
  const v = ctx.createGain();
  v.gain.setValueAtTime(0.0001, t0);
  v.gain.exponentialRampToValueAtTime(g, t0 + Math.min(0.02, d * 0.4));
  v.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  s.connect(fl); fl.connect(v); out(v, send);
  s.start(t0, Math.random() * 0.5); s.stop(t0 + d + 0.05); done(s);
}

// Page-link motifs: at most THREE notes, clean sine tones (no overtones, almost no
// reverb), each with a different contour / rhythm / register so no two are alike.
// All notes come from the same pentatonic palette.
const MOTIFS = {
  research:   { notes: [N.A4, N.D5, N.A5], step: 0.10 },   // rising leaps, open — a question
  playground: { notes: [N.E5, N.A5, N.C6], step: 0.07 },   // bright quick rise, high register — playful (no repeated notes)
  about:      { notes: [N.G5, N.E5, N.C5], step: 0.13 },   // slow descending steps — settling in
  resume:     { notes: [N.G4, N.D5, N.G4], step: 0.11 },   // low–high–low arch — steady, formal
  contact:    { notes: [N.E5, N.C5, N.G5], step: 0.085 },  // zig-zag — reaching out
};
const motifSound = ({ notes, step }) => ({ gap: 400, prio: 2, run: () => notes.forEach((f, i) => {
  const last = i === notes.length - 1;
  tone({ f, d: last ? 0.26 : step * 1.4, g: 0.03, t: i * step, send: 0.12 });   // short notes don't overlap; only the last rings
}) });

// ── Sound library ──────────────────────────────────────────────
// Each entry: { gap: min ms between plays, prio: 0 low … 2 high, run(arg) }
const lib = {
  // Intro "ding": one crisp, delicate electronic tone (C7 + a faint G7), played once on entry.
  ding:      { gap: 0,   prio: 3, run: () => { tone({ f: 2093, a: 0.002, d: 0.55, g: 0.028, send: 0.3 }); tone({ f: 3136, a: 0.002, d: 0.3, g: 0.007, send: 0.3 }); } },
  hover:     { gap: 90,  prio: 0, run: () => tone({ f: 2400, d: 0.03, g: 0.012, send: 0.05 }) },
  click:     { gap: 60,  prio: 1, run: () => { noise({ d: 0.012, g: 0.05, f: 4200 }); tone({ type: "triangle", f: 880, to: 620, d: 0.06, g: 0.045, send: 0.15 }); } },
  nav:       { gap: 60,  prio: 1, run: () => { noise({ d: 0.012, g: 0.04, f: 3200 }); tone({ f: 740, d: 0.09, g: 0.04, send: 0.2 }); tone({ f: 1110, d: 0.07, g: 0.016, t: 0.01, send: 0.2 }); } },
  menuOpen:  { gap: 200, prio: 2, run: () => { tone({ f: N.E5, d: 0.12, g: 0.035, send: 0.3 }); tone({ f: N.B5, d: 0.16, g: 0.03, t: 0.06, send: 0.4 }); } },
  menuClose: { gap: 200, prio: 2, run: () => { tone({ f: N.B5, d: 0.1, g: 0.03, send: 0.3 }); tone({ f: N.E5, d: 0.16, g: 0.032, t: 0.06, send: 0.4 }); } },
  pageOut:   { gap: 400, prio: 2, run: () => { noise({ d: 0.34, g: 0.03, f: 500, to: 2600, q: 0.7, send: 0.4 }); tone({ f: N.G4, to: N.C5, d: 0.3, g: 0.028, send: 0.5 }); } },
  pageIn:    { gap: 400, prio: 2, run: () => { tone({ f: N.G5, d: 0.28, g: 0.028, send: 0.6 }); tone({ f: N.E6, d: 0.32, g: 0.012, t: 0.03, send: 0.7 }); } },
  home:      { gap: 500, prio: 2, run: () => { [N.G4, N.C5, N.E5].forEach((f, i) => tone({ f, d: 0.26, g: 0.032, t: i * 0.075, send: 0.55 })); } },
  on:        { gap: 0,   prio: 3, run: () => { tone({ f: N.C5, d: 0.14, g: 0.04, send: 0.4 }); tone({ f: N.G5, d: 0.22, g: 0.036, t: 0.08, send: 0.5 }); } },
  off:       { gap: 0,   prio: 3, run: () => { tone({ f: N.G5, d: 0.12, g: 0.035, send: 0.3 }); tone({ f: N.C5, d: 0.2, g: 0.03, t: 0.07, send: 0.4 }); } },

  // Generic section change (About, Research, case study…): steps up the pentatonic scale.
  ...Object.fromEntries(Object.entries(MOTIFS).map(([k, n]) => ["route:" + k, motifSound(n)])),

  // Section change (all pages, incl. Work projects): steps up the C-major pentatonic scale —
  // 1st section = do (C5), 2nd = re (D5), 3rd = mi (E5), then sol, la. Scrolling back steps lower.
  section: { gap: 380, prio: 2, run: ({ index = 0, dir = 1 }) => {
    const f = PENTA[(((dir < 0 ? index - 1 : index) % 5) + 5) % 5] * (dir < 0 ? 0.5 : 1);
    tone({ f, d: 0.26, g: 0.034, send: 0.45 }); tone({ f: f * 1.5, d: 0.2, g: 0.012, t: 0.03, send: 0.5 });
  } },

  // Optional per-project override: set `sound: "<name>"` on a project and add a matching entry here.
};

// ── Public API ─────────────────────────────────────────────────
function play(name, arg = {}) {
  if (!running()) return;
  const s = lib[name]; if (!s) return;
  const t = now();
  if (t - (last[name] || 0) < s.gap) return;                 // per-sound cooldown
  if (s.prio < 2 && t - lastAny < 45) return;                // rate-limit tiny sounds
  if (voices > (s.prio >= 2 ? 14 : 6)) return;               // voice cap; low-priority dropped first
  last[name] = lastAny = t;
  if (name.startsWith("route:")) lastRoute = t;
  try { s.run(arg); } catch { /* never let audio break the UI */ }
}

// Intro ding: plays at most once per page load, never again on in-app navigation.
function fireIntro(deferred) {
  if (introDone || !introWanted || !enabled) return false;
  introDone = true; play("ding");
  if (deferred) introCb?.();                // let the caller re-sync its visual
  return true;
}

function setEnabled(on, { silent = false } = {}) {
  pending = false;                          // any explicit choice answers the first-visit question
  if (on) {
    if (!ensureContext()) return false;
    enabled = true; store.set(true);
    ctx.resume().then(() => { unlocked = true; if (!silent) play("on"); });
  } else {
    if (running() && !silent) play("off");
    enabled = false; store.set(false);
  }
  listeners.forEach((fn) => fn(enabled, pending));
  return true;
}

// ── Page-level behaviour ───────────────────────────────────────
let secTimer = 0, secLast = 0, secIdx = -1, secSuppress = 0;

function onIndexChange(e) {
  const { id, index } = e.detail;
  const dir = index >= secIdx ? 1 : -1;
  secIdx = index;
  if (index < 0) { clearTimeout(secTimer); return; }   // back above the first section (e.g. the hero): stay silent
  if (now() < secSuppress) return;
  clearTimeout(secTimer);
  // Debounce: during a fast scroll only the section we settle on makes a sound.
  secTimer = setTimeout(() => {
    if (now() - secLast < 380) return;
    secLast = now();
    const el = id && document.getElementById(id);
    const profile = el?.dataset.sound;
    if (profile && lib[profile]) play(profile, { dir });
    else play("section", { index: Math.max(0, index), dir });
  }, 170);
}

function onHover(e) {
  if (e.pointerType !== "mouse") return;
  // Ignore "hovers" caused by content scrolling under a still pointer.
  if (now() - lastMove > 120) return;
  const el = e.target.closest?.("a, button, [role=button], [data-cursor]");
  if (!el || el === lastHoverEl || el.disabled) return;
  lastHoverEl = el;
  play("hover");
}

function onClick(e) {
  const el = e.target.closest?.("a, button, [role=button], [data-jump]");
  if (!el || el.disabled) return;
  if (el.closest(".sound-toggle, .header__menu")) return;              // these have their own sounds
  const href = el.getAttribute("href");
  if (href === "#/" || href === "#/work") return;                      // "home" is played by the router
  const route = el.dataset.route;
  if (route && MOTIFS[route] && el.matches(".nav-link, .menu__link")) { play("route:" + route); return; }   // page links get their own motif
  const isNav = el.matches(".nav-link, .menu__link, .index__link, .menu__index-list a, [data-jump]");
  play(isNav ? "nav" : "click");
}

export const sound = {
  get enabled() { return enabled; },
  /** "on" | "off" | "pending" (first visit, not answered yet — silent until answered). */
  get status() { return pending ? "pending" : enabled ? "on" : "off"; },
  /**
   * Play the one-time intro ding. Returns true if it played right now (autoplay allowed).
   * If the browser blocks audio, it plays after the first eligible gesture and `onDeferred`
   * is called then so the visual can be replayed in sync. A saved mute is respected.
   */
  intro(onDeferred) {
    if (!enabled || introDone) return false;
    introWanted = true; introCb = onDeferred;
    if (!ensureContext()) return false;
    if (ctx.state === "running") { unlocked = true; return fireIntro(false); }
    return false;
  },
  turnOn() { return setEnabled(true); },
  turnOff() { return setEnabled(false); },
  play,
  /** True if a page-link motif played in the last `ms` ms (used to skip the generic page-change sound). */
  recentRoute(ms = 900) { return now() - lastRoute < ms; },
  toggle() { return setEnabled(!enabled); },
  onChange(fn) { listeners.add(fn); fn(enabled, pending); return () => listeners.delete(fn); },
  /** Call when a new page mounts: resets section tracking and mutes the initial index event. */
  pageMounted() { secIdx = -1; secSuppress = now() + 900; clearTimeout(secTimer); lastHoverEl = null; },

  init() {
    enabled = store.get() !== "off";          // default ON; only an explicit opt-out is remembered
    pending = false;
    // Audio can only start after a user gesture; unlock on the first one.
    if (enabled) {
      const unlock = (e) => {
        removeEventListener("pointerdown", unlock, true); removeEventListener("keydown", unlock, true); removeEventListener("touchend", unlock, true);
        if (!enabled || !ensureContext()) return;
        const onToggle = !!e?.target?.closest?.(".sound-toggle");   // they are about to change sound themselves
        ctx.resume().then(() => {
          unlocked = true;
          if (introWanted && !introDone) { if (onToggle) introDone = true; else fireIntro(true); }
        });
      };
      addEventListener("pointerdown", unlock, true); addEventListener("keydown", unlock, true); addEventListener("touchend", unlock, true);
    }
    addEventListener("pointermove", () => { lastMove = now(); }, { passive: true });
    document.addEventListener("pointerover", onHover, { passive: true });
    document.addEventListener("pointerout", (e) => { if (!e.relatedTarget || !lastHoverEl?.contains(e.relatedTarget)) lastHoverEl = null; }, { passive: true });
    document.addEventListener("click", onClick, true);
    addEventListener("index:change", onIndexChange);
    document.addEventListener("visibilitychange", () => {   // silence in background tabs
      if (!ctx) return;
      if (document.hidden) ctx.suspend(); else if (enabled && unlocked) ctx.resume();
    });
    listeners.forEach((fn) => fn(enabled, pending));
  },
};
