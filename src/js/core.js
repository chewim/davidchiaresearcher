/** Shared page context, read once. */
export const page = document.body.dataset.page;
export const lang = document.documentElement.lang === "en" ? "en" : "es";
export const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const strings =
  lang === "en"
    ? {
        backToTop: "Back to top",
        contact: "Contact",
        talk: "Let's talk",
        book: "Book 15 min",
        cv: "View CV",
        reading: "Reading",
        copied: "Copied",
      }
    : {
        backToTop: "Volver arriba",
        contact: "Contactar",
        talk: "Hablemos",
        book: "Agendar 15 min",
        cv: "Ver CV",
        reading: "Lectura",
        copied: "Copiado",
      };

/** Data saver or a very slow connection: lighter experience (no slideshows, no autoplay, no smooth scroll). */
export function detectLiteMode() {
  const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ""))) document.documentElement.classList.add("is-lite");
}
