// ─────────────────────────────────────────────────────────────
// Content for the secondary pages. Each page has its own contextual
// sidebar, generated from `sections` (set `sidebar: false` for none).
//
// Slot types:
//   { label, value }                → text; `value: null` renders a placeholder
//   { label, verb, ... }            → custom placeholder wording
//   { type: "media", label, ratio } → image/video slot (`media` = slot object)
// Fill a `value` / `media` and the placeholder disappears.
// ─────────────────────────────────────────────────────────────
import { site } from "./site.js";

const text = (label, value = null, verb) => ({ label, value, verb });
const image = (label, ratio = "16 / 10", media = null) => ({ type: "media", label, ratio, media });

export const pages = {
  research: {
    title: "Research",
    lede: "Academic research, independent studies, and emerging technology exploration.",
    sidebarTitle: "Research",
    sections: [
      { id: "academic", label: "Academic Research", slots: [text("Research summary"), text("Research materials", null, "to be uploaded"), image("Research image", "16 / 9")] },
      { id: "independent", label: "Independent Studies", slots: [text("Study summary"), text("Study materials", null, "to be uploaded")] },
      { id: "emerging", label: "Emerging Technology", slots: [text("Exploration summary"), image("Exploration image", "16 / 9")] },
    ],
  },

  playground: {
    title: "Playground",
    lede: "Experimental projects, creative coding, and personal creative work.",
    sidebarTitle: "Playground",
    sections: [
      { id: "my-garden", label: "My Garden", heading: "My Garden", slots: [text("Category"), text("Date"), text("Project description"), image("Project image", "16 / 9")] },
      { id: "my-design-mind", label: "My Design Mind", heading: "My Design Mind", slots: [text("Category"), text("Date"), text("Project description"), image("Project image", "16 / 9")] },
      { id: "creative-coding", label: "Creative Coding", slots: [text("Creative coding experiments"), image("Experiment preview", "16 / 9")] },
      { id: "personal-creative", label: "Personal Creative Work", slots: [text("Personal creative work"), image("Work preview", "16 / 9")] },
    ],
  },

  about: {
    title: "About",
    lede: null, // intentionally empty — the short introduction lives on Work
    sidebarTitle: "About",
    sections: [
      { id: "story", label: "My Story", slots: [
        { label: "Current study", value: `${site.role}, ${site.affiliation}` }, // provided by Keyi
        text("Program and degree"),
        text("Personal journey"),
        text("Educational background"),
        text("Transition into design"),
        image("Portrait or personal image", "4 / 5"),
      ] },
      { id: "philosophy", label: "Design Philosophy", slots: [text("Design values"), text("Perspectives on design"), text("Ways of thinking")] },
      { id: "beyond", label: "Beyond Design", slots: [text("Personality"), text("Hobbies"), text("Interests"), text("Life outside design"), image("Personal image", "16 / 9")] },
    ],
  },

  resume: {
    title: "Résumé",
    lede: "A downloadable PDF and professional links.",
    sidebar: false,
    sections: [
      { id: "pdf", label: "Résumé PDF", slots: [{ type: "resume" }] },
      { id: "links", label: "Professional links", slots: [
        text("Email address", site.contact.email), text("LinkedIn URL", site.contact.linkedin), text("Other professional link", site.contact.other)] },
    ],
  },

  contact: {
    title: "Contact",
    lede: "Ways to reach me.",
    sidebar: false,
    sections: [
      { id: "reach", label: "Contact", slots: [
        text("Email address", site.contact.email), text("LinkedIn URL", site.contact.linkedin), text("Other professional link", site.contact.other)] },
    ],
  },
};
