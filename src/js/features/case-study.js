/** Case study pages: reading time and table-of-contents scrollspy. */
import { page, strings } from "../core.js";

/* ---------------------------------------------------------------------
 * Reading time badge (case study pages)
 * ------------------------------------------------------------------- */

export function initReadingTime() {
  if (page !== "case" && page !== "product") return;
  const content = document.querySelector(".case-content");
  const meta = document.querySelector(".case-meta");
  if (!content || !meta) return;

  const words = content.textContent.trim().split(/\s+/).length;
  const minutes = Math.max(1, Math.round(words / 200));
  const item = document.createElement("div");
  item.innerHTML = `<dt>${strings.reading}</dt><dd class="reading-time">${minutes} min</dd>`;
  meta.appendChild(item);
}

/* ---------------------------------------------------------------------
 * Case table-of-contents spy: highlights the section currently in view
 * instead of a fixed progress bar, so nothing overlaps the content.
 * ------------------------------------------------------------------- */

export function initCaseTocSpy() {
  if (page !== "case" || !("IntersectionObserver" in window)) return;

  const sections = Array.from(document.querySelectorAll(".case-section[id]"));
  const tocLinks = Array.from(document.querySelectorAll(".case-toc a"));
  if (!sections.length || !tocLinks.length) return;

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const id = entry.target.id;
        tocLinks.forEach((link) => {
          link.classList.toggle("is-active", link.getAttribute("href") === `#${id}`);
        });
      });
    },
    { rootMargin: "-15% 0px -70% 0px", threshold: 0 }
  );

  sections.forEach((section) => io.observe(section));
}
