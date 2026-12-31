import { sound } from "./sound.js";

// Mild, non-blocking sound notice at the bottom of the screen.
//  • First visit ("pending"): asks whether to enable sound; stays until answered.
//  • Return visit with sound on: a brief "Sound is on · Turn off" hint at load.
//  • Return visit with sound off: nothing.
export function initSoundNotice() {
  const status = sound.status;
  if (status === "off") return;

  const box = document.createElement("div");
  box.className = "sound-notice";
  box.setAttribute("role", "status");
  box.innerHTML = status === "pending"
    ? `<p class="sound-notice__text"><strong>Enable sound?</strong> Soft interface sounds, no music.</p>
       <div class="sound-notice__actions"><button type="button" class="sn-btn sn-btn--primary" data-a="on">Sound on</button><button type="button" class="sn-btn" data-a="off">No thanks</button></div>`
    : `<p class="sound-notice__text">Sound is on</p>
       <div class="sound-notice__actions"><button type="button" class="sn-btn" data-a="off">Turn off</button></div>`;
  document.body.append(box);

  let timer = 0;
  const hide = () => { clearTimeout(timer); box.classList.remove("is-in"); setTimeout(() => box.remove(), 500); off(); };
  const arm = () => { if (status === "on") { clearTimeout(timer); timer = setTimeout(hide, 6500); } };

  box.addEventListener("click", (e) => {
    const a = e.target.closest("[data-a]")?.dataset.a;
    if (!a) return;
    a === "on" ? sound.turnOn() : sound.turnOff();
    hide();
  });
  box.addEventListener("pointerenter", () => clearTimeout(timer));
  box.addEventListener("pointerleave", arm);
  box.addEventListener("focusin", () => clearTimeout(timer));
  box.addEventListener("focusout", arm);
  // Answering through the header toggle also closes the first-visit question.
  const off = sound.onChange((_on, pending) => { if (status === "pending" && !pending && box.isConnected) hide(); });

  setTimeout(() => { box.classList.add("is-in"); arm(); }, 900);
}
