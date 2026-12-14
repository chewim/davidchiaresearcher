/**
 * davidchia.es — script entry point (bundled by tools/build.mjs into dist/js/main.js).
 * Progressive enhancement only: every page works without JavaScript; each feature
 * looks for its own markup and does nothing when it is not on the page.
 */
import { renderChrome } from "./chrome.js";
import { detectLiteMode } from "./core.js";
import { initReveal } from "./features/reveal.js";
import { initMediaFrames, initLazyVideos, initGalleries, initPicSlides, initEntryCue } from "./features/media.js";
import { initHeroCity } from "./features/hero-city.js";
import { initHow } from "./features/how.js";
import { initSmoothScroll, initParallaxWall, initWallTouch, initAwards, initHeaderScrollState, initScrollspy } from "./features/scroll.js";
import { initBackLink, initFloatingActions, initCopyButtons } from "./features/navigation.js";
import { initReadingTime, initCaseTocSpy } from "./features/case-study.js";
import { initServiceWorker } from "./features/offline.js";

// Header, navigation and footer first: later features hook into them.
renderChrome();
detectLiteMode();

initMediaFrames();
initLazyVideos();
initServiceWorker();
initSmoothScroll();
initHeroCity();
initHow();
initBackLink();
initWallTouch();
initAwards();
initPicSlides();
initEntryCue();
initGalleries();
initParallaxWall();
initReveal();
initScrollspy();
initFloatingActions();
initReadingTime();
initCaseTocSpy();
initCopyButtons();
initHeaderScrollState();
