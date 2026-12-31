import { sound } from "./sound.js";

// On each load (while sound is on): the header toggle gives one gentle flash and a
// thin hint appears beneath it — "Sound on · click to turn off". It fades by itself.
// Sound off → nothing is shown.
export function initSoundHint(toggle) {
  if (!toggle || sound.status !== "on") return;

  const hint = document.createElement("div");
  hint.className = "sound-hint";
  hint.setAttribute("aria-hidden", "true");   // the toggle's own aria-label already says this
  hint.textContent = "Sound on · click to turn off";
  document.body.append(hint);

  let timer = 0, gone = false;
  const place = () => { const r = toggle.getBoundingClientRect(); hint.style.right = Math.max(8, innerWidth - r.right - 4) + "px"; };
  const hide = () => {
    if (gone) return; gone = true; clearTimeout(timer);
    hint.classList.remove("is-in"); toggle.classList.remove("is-nudge");
    setTimeout(() => hint.remove(), 500); off();
  };
  const arm = () => { clearTimeout(timer); timer = setTimeout(hide, 4500); };

  toggle.addEventListener("pointerenter", () => clearTimeout(timer));
  toggle.addEventListener("pointerleave", () => { if (!gone) arm(); });
  toggle.addEventListener("click", hide);                      // they found it — done
  const off = sound.onChange((on) => { if (!on) hide(); });    // turned off any other way

  setTimeout(() => {
    if (gone) return;
    place(); hint.classList.add("is-in"); toggle.classList.add("is-nudge"); arm();
    setTimeout(() => toggle.classList.remove("is-nudge"), 1400);
  }, 1100);
}
