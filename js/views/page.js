import { esc, pad, field, media, splitChars, ph } from "../util.js";
import { site } from "../data/site.js";
import { pages } from "../data/pages.js";
import { indexNav } from "../components/indexNav.js";
import { reveal } from "../components/reveal.js";

export const hasPage = (r) => r in pages;

function slotHtml(s) {
  if (s.type === "media") return `<div data-reveal>${media(s.media, { label: s.label, ratio: s.ratio })}</div>`;
  if (s.type === "resume") {
    return site.resumePdf
      ? `<div class="block" data-reveal><h3 class="block__label">Résumé</h3><div class="prose"><a class="btn btn--solid" href="${esc(site.resumePdf)}" download>Download PDF <span class="btn__arrow" aria-hidden="true">↓</span></a></div></div>`
      : `<div data-reveal>${media(null, { label: "Résumé PDF", ratio: "8.5 / 11", cls: "media--doc" })}</div>`;
  }
  return `<div class="block" data-reveal><h3 class="block__label">${esc(s.label)}</h3><div class="prose">${field(s.value, s.label, s.verb)}</div></div>`;
}

export function pageView(route) {
  const pg = pages[route];
  const withIndex = pg.sidebar !== false && pg.sections.length > 1;
  const items = pg.sections.map((s) => ({ id: s.id, label: s.label }));
  const idx = withIndex ? indexNav(items, { title: pg.sidebarTitle || pg.title }) : null;

  const sections = pg.sections.map((s, n) => `
    <section class="cs" id="${esc(s.id)}" aria-labelledby="${esc(s.id)}-t">
      <header class="cs__head" data-reveal>
        ${withIndex ? `<span class="cs__num mono">${pad(n + 1)}</span>` : ""}
        <h2 class="cs__title" id="${esc(s.id)}-t">${esc(s.heading || s.label)}</h2>
      </header>
      <div class="cs__body">${s.slots.map(slotHtml).join("")}</div>
    </section>`).join("");

  const html = `
  <div class="shell">
    <aside class="shell__index">${idx ? idx.html : ""}</aside>
    <div class="shell__main page">
      <header class="page__head">
        <p class="eyebrow" data-reveal>${esc(pg.title)}</p>
        <h1 class="page__title split" aria-label="${esc(pg.title)}">${splitChars(pg.title)}</h1>
        ${pg.lede ? `<p class="page__lede" data-reveal>${esc(pg.lede)}</p>` : ""}
      </header>
      ${sections}
    </div>
  </div>`;

  return {
    html, title: pg.title,
    indexItems: withIndex ? items : null, indexTitle: pg.sidebarTitle || pg.title,
    mount(root) {
      idx?.mount(root.querySelector(".index"));
      const stop = reveal(root);
      return () => { idx?.destroy(); stop(); };
    },
  };
}
