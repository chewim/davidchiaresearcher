/** Scroll reveal: title line masks, glow word and staggered entrances (IntersectionObserver). */
import { page, prefersReducedMotion } from "../core.js";

function splitTitleLines(el) {
  if (el.dataset.split === "1") return;
  // <br> in the markup marks a deliberate break (e.g. one sentence per line);
  // each part still wraps naturally (balanced) if it doesn't fit the width
  const parts = el.innerHTML.split(/<br\s*\/?>/i).map((h) => {
    const d = document.createElement("div"); d.innerHTML = h; return d.textContent.trim().replace(/\s+/g, " ");
  }).filter(Boolean);
  if (parts.join(" ").split(" ").length < 2) return; // nothing meaningful to split

  // Measure line breaks on the actual continuous text run (not separate
  // word spans), with Range() over the real text node, so the lines we
  // lock in are exactly the ones the browser lays out.
  // If a deliberate part doesn't fit on one line (narrow screens), drop the
  // <br>s and balance the whole sentence instead, so no line is left orphaned
  const measure = (list) => {
  const lines = [];
  list.forEach((text) => {
    const words = text.split(" ");
    el.textContent = text;
    const textNode = el.firstChild;
    const range = document.createRange();
    let lineStart = 0, lastTop = null, pos = 0;
    words.forEach((word) => {
      const start = pos;
      const end = start + word.length;
      pos = end + 1; // skip the following space
      range.setStart(textNode, start);
      range.setEnd(textNode, end);
      const top = range.getBoundingClientRect().top;
      if (lastTop === null) lastTop = top;
      if (top !== lastTop) {
        lines.push(text.slice(lineStart, start).trim());
        lineStart = start;
        lastTop = top;
      }
    });
    lines.push(text.slice(lineStart).trim());
  });
  return lines;
  };
  let lines = measure(parts);
  if (parts.length > 1 && lines.length > parts.length) lines = measure([parts.join(" ")]);
  // Avoid a single-word last line: pull one word down from the line above
  const n = lines.length;
  if (n > 1 && !/\s/.test(lines[n - 1]) && lines[n - 2].split(" ").length >= 3) {
    const prev = lines[n - 2].split(" ");
    lines[n - 1] = prev.pop() + " " + lines[n - 1];
    lines[n - 2] = prev.join(" ");
  }

  el.textContent = "";
  lines.forEach((lineText, i) => {
    const mask = document.createElement("span");
    mask.className = "reveal-line-mask";
    const inner = document.createElement("span");
    inner.className = "reveal-line-inner";
    inner.style.transitionDelay = `${i * 70}ms`;
    inner.textContent = lineText;
    mask.appendChild(inner);
    el.appendChild(mask);
  });

  el.dataset.split = "1";
  el.classList.add("is-split");
  applyGlow(el);
  // once the lines have slid in, drop the clipping so nothing (descenders, glow) gets cut
  const unclipAll = () => setTimeout(() => el.classList.add("is-revealed"), 1300);
  if (el.classList.contains("is-visible") || prefersReducedMotion) unclipAll();
  else new MutationObserver((list, obs) => {
    if (el.classList.contains("is-visible")) { obs.disconnect(); unclipAll(); }
  }).observe(el, { attributes: true, attributeFilter: ["class"] });
}

// One glowing word per screen (data-glow on the title), like the banner's "builder"

function applyGlow(el) {
  const word = el.dataset.glow;
  if (!word) return;
  const re = new RegExp("(^|\\s)(" + word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")(?=[\\s.,;:!?]|$)", "i");
  const inners = el.querySelectorAll(".reveal-line-inner");
  for (const inner of inners) {
    const m = inner.textContent.match(re);
    if (!m) continue;
    const i = m.index + m[1].length;
    const txt = inner.textContent;
    inner.textContent = "";
    inner.append(txt.slice(0, i));
    const s = document.createElement("span");
    s.className = "glow-word";
    s.textContent = txt.slice(i, i + m[2].length);
    inner.append(s, txt.slice(i + m[2].length));
    break;
  }
  // the line masks clip the glow during the reveal; let it breathe afterwards
  const unclip = () => setTimeout(() => el.classList.add("is-revealed"), 1300);
  if (el.classList.contains("is-visible") || prefersReducedMotion) unclip();
  else new MutationObserver((list, obs) => {
    if (el.classList.contains("is-visible")) { obs.disconnect(); unclip(); }
  }).observe(el, { attributes: true, attributeFilter: ["class"] });
}

/* Structural groups: rather than hand-tagging every paragraph, card and
 * figure across every page with .stagger-item, we recognize the site's
 * existing containers and reveal their direct children in sequence.
 * Adding a new case study or section automatically inherits the same
 * rhythm — nothing to remember to tag by hand. */
const AUTO_GROUPS = [
  { container: ".case-section", items: "h2, h3, p, ul, ol, figure, blockquote, table, .callout", step: 90 },
  { container: ".evidence-flow", items: ".evidence-flow__step, .evidence-flow__arrow", step: 100 },
  { container: ".cv-section", items: ".cv-item, .tag-list", step: 70 },
];

function directChildren(el, selector) {
  return Array.from(el.children).filter((child) => child.matches(selector));
}

function revealFamilyFor(el) {
  if (el.tagName === "FIGURE" || el.classList.contains("case-figure")) return "reveal-visual";
  return "reveal";
}

function prepareAutoGroups() {
  const groups = [];
  AUTO_GROUPS.forEach(({ container, items, step }) => {
    document.querySelectorAll(container).forEach((group) => {
      const children = directChildren(group, items);
      if (!children.length) return;
      children.forEach((child) => {
        if (!child.classList.contains("reveal") && !child.classList.contains("reveal-visual")) {
          child.classList.add(revealFamilyFor(child));
        }
      });
      group.classList.add("reveal-group");
      groups.push({ el: group, children, step });
    });
  });
  return groups;
}

function showAllRevealTargets() {
  document
    .querySelectorAll(".reveal, .reveal-title, .reveal-visual")
    .forEach((el) => el.classList.add("is-visible"));
}

export function initReveal() {
  function run() {
    const titles = document.querySelectorAll(".reveal-title");
    titles.forEach(splitTitleLines);

    if (prefersReducedMotion || !("IntersectionObserver" in window)) {
      // Still group + split for correct static layout; the reduced-motion
      // CSS block neutralizes the transitions themselves.
      prepareAutoGroups();
      showAllRevealTargets();
      return;
    }

    const groups = prepareAutoGroups();

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        });
      },
      { threshold: 0, rootMargin: "0px 0px -20% 0px" }
    );
    // Individually-marked elements outside any auto-group (hero, page intros).
    document
      .querySelectorAll(".reveal, .reveal-title, .reveal-visual")
      .forEach((el) => {
        if (!el.closest(".reveal-group") || el.classList.contains("reveal-title")) io.observe(el);
      });

    const maxSpread = 560;
    const groupIo = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const match = groups.find((g) => g.el === entry.target);
          if (match) {
            match.children.forEach((item, i) => {
              item.style.transitionDelay = `${Math.min(i * match.step, maxSpread)}ms`;
              item.classList.add("is-visible");
            });
          }
          groupIo.unobserve(entry.target);
        });
      },
      { threshold: 0, rootMargin: "0px 0px -20% 0px" }
    );
    document.querySelectorAll(".reveal-group").forEach((el) => groupIo.observe(el));
  }

  // Line-splitting measures real text width, so it must run after web fonts
  // are loaded — otherwise it locks in line breaks based on the fallback
  // font's metrics (visible as an awkward wrap/gap once the web font swaps in).
  // Race against a short timeout so a slow or unsupported fonts API never
  // blocks the reveal system. A resolved fonts.ready promise doesn't
  // guarantee the browser has already repainted with the new font at that
  // exact tick, so wait two animation frames before measuring.
  function runAfterLayout() {
    requestAnimationFrame(() => requestAnimationFrame(run));
  }
  if (document.fonts && document.fonts.status !== "loaded") {
    Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 500))]).then(
      runAfterLayout
    );
  } else {
    runAfterLayout();
  }
}
