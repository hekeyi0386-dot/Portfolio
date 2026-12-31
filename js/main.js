import { site } from "./data/site.js";
import { prefersReducedMotion } from "./util.js";
import { initHeader } from "./components/header.js";
import { initCursor } from "./components/cursor.js";
import { initProgress } from "./components/progress.js";
import { jumpTo } from "./components/indexNav.js";
import { sound } from "./components/sound.js";
import { initSoundHint } from "./components/soundHint.js";
import { homeView } from "./views/home.js";
import { projectView } from "./views/project.js";
import { pageView, hasPage } from "./views/page.js";

const app = document.getElementById("app");
const wipe = document.querySelector(".wipe");
const header = initHeader();
const updateProgress = initProgress();
initCursor();
sound.init();
initSoundHint(document.querySelector(".sound-toggle"));

history.scrollRestoration = "manual";
document.getElementById("menu").addEventListener("click", (e) => {
  const a = e.target.closest("[data-jump]");
  if (a) { e.preventDefault(); setTimeout(() => jumpTo(a.dataset.jump), 30); }
});

let cleanup = () => {};
let current = null;
const reduce = prefersReducedMotion;
const toTop = () => scrollTo({ top: 0, behavior: reduce() ? "auto" : "smooth" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parse() {
  const [, a = "", b] = location.hash.replace(/^#/, "").split("/");
  if (a === "project" && b) return { key: `project/${b}`, name: "project", slug: b };
  if (hasPage(a)) return { key: a, name: "page", route: a };
  return { key: "home", name: "home" }; // "", "work" and unknown routes → Work landing (hero)
}

function build(r) {
  if (r.name === "project") return projectView(r.slug);
  if (r.name === "page") return pageView(r.route);
  return homeView();
}

async function render() {
  const r = parse();
  // Already on Work: brand / Work return to the hero instead of re-rendering.
  if (current === r.key && r.name === "home") { sound.play("home"); toTop(); return; }
  const view = build(r) || build({ name: "home" });
  const first = current === null;
  current = r.key;

  const motif = r.name === "page" && sound.recentRoute(); // page links already played their own motif
  if (!first && !motif) sound.play(r.name === "home" ? "home" : "pageOut"); // returning to Work has its own sound
  if (!first && !reduce()) { wipe.className = "wipe is-in"; await sleep(420); }
  cleanup();
  header.close();
  app.innerHTML = view.html;
  scrollTo(0, 0);
  document.title = view.title ? `${view.title} — ${site.name}` : `${site.name} — Portfolio`;
  header.setActive(r.name === "project" || r.name === "home" ? "work" : r.route);
  header.setIndex(view.indexItems, view.indexTitle);
  sound.pageMounted();
  cleanup = view.mount(app) || (() => {});
  updateProgress();
  document.documentElement.classList.add("is-ready");
  if (!first && r.name !== "home" && !motif) sound.play("pageIn");
  if (!first && !reduce()) { wipe.className = "wipe is-out"; await sleep(520); wipe.className = "wipe"; }
  if (!first) { (app.querySelector("h1") || app).setAttribute("tabindex", "-1"); app.querySelector("h1")?.focus({ preventScroll: true }); }
}

// Clicking the brand / Work while already at that hash fires no hashchange.
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href="#/"], a[href="#/work"]');
  if (a && current === "home") { e.preventDefault(); header.close(); sound.play("home"); toTop(); }
});
addEventListener("hashchange", render);
render();
