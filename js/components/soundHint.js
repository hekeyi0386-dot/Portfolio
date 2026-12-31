import { sound } from "./sound.js";

// On each load (while sound is on):
//  • the Sound toggle's yellow highlight pulses gently for ~3 s, with one delicate
//    "ding" in sync with it (once per load — never on in-app navigation);
//  • a plain-text hint appears below it ("Sound on · click to turn off") for a few seconds.
// If the browser blocks audio, the ding (and a replay of the highlight) happens on the
// first eligible interaction. A saved mute shows and plays nothing.
const NUDGE_MS = 3000;     // yellow highlight duration (matches the CSS animation)
const HINT_MS = 4500;      // tooltip visible time

export function initSoundHint(toggle) {
  if (!toggle || sound.status !== "on") return;

  const hint = document.createElement("div");
  hint.className = "sound-hint";
  hint.setAttribute("aria-hidden", "true");   // the toggle's own aria-label already says this
  hint.textContent = "Sound on · click to turn off";
  document.body.append(hint);

  let hintTimer = 0, nudgeTimer = 0, gone = false;
  const place = () => { const r = toggle.getBoundingClientRect(); hint.style.right = Math.max(8, innerWidth - r.right - 4) + "px"; };

  const stopNudge = () => { clearTimeout(nudgeTimer); toggle.classList.remove("is-nudge"); };
  const nudge = () => {                       // (re)start the 3 s highlight
    stopNudge(); void toggle.offsetWidth; toggle.classList.add("is-nudge");
    nudgeTimer = setTimeout(stopNudge, NUDGE_MS + 100);
  };
  const hideHint = () => {                    // tooltip only — the highlight finishes on its own
    if (gone) return; gone = true; clearTimeout(hintTimer);
    hint.classList.remove("is-in"); setTimeout(() => hint.remove(), 500); off();
  };
  const arm = () => { clearTimeout(hintTimer); hintTimer = setTimeout(hideHint, HINT_MS); };

  toggle.addEventListener("pointerenter", () => clearTimeout(hintTimer));
  toggle.addEventListener("pointerleave", () => { if (!gone) arm(); });
  toggle.addEventListener("click", () => { hideHint(); stopNudge(); });   // they found it — done
  const off = sound.onChange((on) => { if (!on) { hideHint(); stopNudge(); } });

  setTimeout(() => {
    if (gone) return;
    place(); hint.classList.add("is-in"); arm();
    nudge();
    sound.intro(nudge);                        // ding now if allowed; otherwise on first gesture (+ replay highlight)
  }, 1100);
}
