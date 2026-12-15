# davidchia.es

Portfolio of David Chia — AI Product Builder & Owner · XR, Spatial UX.
Static site: HTML rendered at build time, CSS and JS bundled and minified, deployed to GitHub Pages.

## Commands

```bash
npm install        # once
npm run dev        # build + serve dist/ on http://localhost:8000
npm run build      # build into dist/ (fails on any broken local link)
```

Every push to `main` builds and deploys automatically (`.github/workflows/deploy-pages.yml`).
`dist/` is build output and is not committed.

## Structure

```
src/
  layouts/base.html        page shell: <head> (meta, canonical, hreflang, Open Graph), header/footer slots, script
  pages/*.html             one file per URL: front matter (title, description, lang, page, alternate) + body
  sections/home.html       the home, built from data + components (one template for ES and EN)
  components/ui.html       reusable UI: btn_duo, entry (project card), split (sticky intro + card list)
  data/
    site.json              name, url, email, links, theme colour
    home.json              all home copy, ES and EN (hero, phases, cards, awards, contact)
    redirects.json         legacy URLs -> current pages
  css/
    main.css               entry point; @import order is the cascade order
    base/                  fonts, foundation tokens, reset, a11y, typography, layout
    components/            header, buttons, footer, reveal, floating actions, gallery…
    sections/ pages/       original home sections, case studies, CV, product pages
    themes/                site-wide dark themes
    design-system/         current design system (tokens, 7 type roles, grid, components, home) — wins the cascade
    standalone/            page-only stylesheets (design-system.css)
  js/
    main.js                entry point: renders the chrome, then starts each feature
    chrome.js              header, navigation, mega menu, language switch, footer
    core.js                shared page context (page, lang, reduced motion, strings)
    features/              one module per behaviour (reveal, media, hero-city, how, scroll, navigation…)
public/                    copied as-is: images, fonts, PDFs, service worker, CNAME, vendor/lenis
tools/build.mjs            the build (esbuild + Nunjucks)
```

## Conventions

- **Content** of the home lives in `src/data/home.json`; add a project by adding an item, not markup.
- **Type**: one family, Mona Sans (`--font-sans`). Only the 7 roles (`--fs-hero`, `display`, `title`, `lead`, `body`, `small`, `label`) and weights 300 · 400 · 500. Labels use `--font-label` + `--fw-label` (300, uppercase, tracked); tracking comes from `--ls-display` / `--ls-title` / `--ls-lead` / `--ls-body`. `--font-mono` (system mono) is for real code only.
- **Assets** get a content hash in their URL at build time — never version files by hand.
- **Scroll**: features react to the scroll through `onScroll(fn, nearElement)` in `src/js/core.js` (one listener, one frame, only while the element is near the screen). Do not add scroll listeners of your own.
- **Breakpoints**: layout switches at `720px` (mobile ≤ 720). The header has its own: full pill menu from `961px`, hamburger menu up to `960px` (the full menu needs that width in Spanish). Header rules use `max-width: 960px` / `min-width: 961px`, in CSS and in `chrome.js`.
- **Motion** is progressive: everything works without JavaScript and with reduced motion.
- **Images**: WebP/JPEG sized for their display size, `loading="lazy"` and `decoding="async"` below the fold.

## Third-party

- [Lenis](https://github.com/darkroomengineering/lenis) 1.3.30 (MIT) — smooth wheel scrolling on desktop, loaded on demand.
- Mona Sans (SIL OFL), self-hosted.
