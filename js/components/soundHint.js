import { sound } from "./sound.js";

// On each load (while sound is on) the Sound toggle gets a very soft yellow glow that
// fades in and out over ~3 s, in sync with the one-time intro ding (once per load,
// never on in-app navigation). If the browser blocks audio, the ding — and a replay of
// the glow — happen on the first eligible interaction. A saved mute shows/plays nothing.
const GLOW_MS = 3000;      // matches the CSS animation

export function initSoundHint(toggle) {
  if (!toggle || sound.status !== "on") return;

  let timer = 0, gone = false;
  const stop = () => { clearTimeout(timer); toggle.classList.remove("is-nudge"); };
  const glow = () => {                        // (re)start the 3 s glow
    stop(); void toggle.offsetWidth; toggle.classList.add("is-nudge");
    timer = setTimeout(stop, GLOW_MS + 100);
  };

  toggle.addEventListener("click", () => { gone = true; stop(); });                    // they found it — done
  sound.onChange((on) => { if (!on) { gone = true; stop(); } });                       // turned off any other way

  setTimeout(() => {
    if (gone) return;
    glow();
    sound.intro(glow);                        // ding now if allowed; otherwise on first gesture (+ replay the glow)
  }, 1100);
}
