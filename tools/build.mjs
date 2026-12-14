#!/usr/bin/env node
/**
 * Build davidchia.es into dist/.
 *
 *   npm run build      build once
 *   npm run dev        build and serve dist/ on http://localhost:8000
 *
 * src/pages/*.html        pages: front matter (key: value) + body (Nunjucks)
 * src/layouts/            page shell: <head>, header/footer slots, scripts
 * src/components/         reusable UI macros (buttons, project card, split section)
 * src/sections/           larger page sections (the home)
 * src/data/*.json         content and settings, available as `data.<file>` and `site`
 * src/css/main.css        stylesheet entry (@import order = cascade order) -> css/styles.css
 * src/css/standalone/     page-only stylesheets -> css/<name>.css
 * src/js/main.js          script entry (ES modules) -> js/main.js
 * public/                 copied as-is: images, fonts, PDFs, service worker, CNAME…
 *
 * CSS and JS are bundled and minified; their URLs get a content hash (?v=…) so
 * browsers only download what changed. The build fails on any broken local link.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";
import nunjucks from "nunjucks";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "src");
const DIST = path.join(ROOT, "dist");
const read = (file) => fs.readFileSync(file, "utf8");
const write = (file, content) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
};
const versions = {};
const emit = (rel, content) => {
  write(path.join(DIST, rel), content);
  versions[rel] = `${rel}?v=${createHash("sha1").update(content).digest("hex").slice(0, 8)}`;
};

async function bundle(entry, options) {
  const result = await esbuild.build({ entryPoints: [entry], bundle: true, minify: true, write: false, logLevel: "warning", ...options });
  return result.outputFiles[0].text;
}

async function buildAssets() {
  // url() in CSS point at public files (fonts, images): keep them as they are.
  const css = { loader: { ".css": "css" }, external: ["*.woff2", "*.svg", "*.png", "*.jpg", "*.webp"] };
  emit("css/styles.css", await bundle(path.join(SRC, "css/main.css"), css));
  for (const file of fs.readdirSync(path.join(SRC, "css/standalone"))) {
    emit(`css/${file}`, await bundle(path.join(SRC, "css/standalone", file), css));
  }
  emit("js/main.js", await bundle(path.join(SRC, "js/main.js"), { format: "iife", target: "es2019" }));
}

function frontMatter(text) {
  const meta = {};
  if (!text.startsWith("---\n")) return [meta, text];
  const end = text.indexOf("\n---\n", 4);
  for (const line of text.slice(4, end).split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return [meta, text.slice(end + 5)];
}

function buildPages() {
  const data = Object.fromEntries(
    fs.readdirSync(path.join(SRC, "data")).map((f) => [path.parse(f).name, JSON.parse(read(path.join(SRC, "data", f)))])
  );
  const site = data.site;
  const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(SRC), { autoescape: false, throwOnUndefined: true });
  env.addGlobal("site", site).addGlobal("data", data);
  env.addGlobal("asset", (rel) => {
    if (!versions[rel]) throw new Error(`Unknown asset: ${rel}`);
    return versions[rel];
  });
  env.addFilter("pad2", (n) => String(n).padStart(2, "0"));

  const pages = [];
  for (const file of fs.readdirSync(path.join(SRC, "pages")).sort()) {
    const [meta, body] = frontMatter(read(path.join(SRC, "pages", file)));
    const ctx = { robots: null, alternate: null, styles: null, ...meta };
    ctx.canonical = `${site.url}/${file === "index.html" ? "" : file}`;
    const content = env.renderString(body, ctx).replace(/\n+$/, "");
    write(path.join(DIST, file), env.render("layouts/base.html", { ...ctx, content }));
    pages.push(ctx);
  }
  for (const [from, to] of Object.entries(data.redirects)) {
    const target = "../".repeat(from.split("/").length - 1) + to;
    write(path.join(DIST, from),
      `<!DOCTYPE html>\n<html><head><meta charset="UTF-8" /><title>${site.name}</title>` +
      `<link rel="canonical" href="${target}" /><meta name="robots" content="noindex" />` +
      `<meta http-equiv="refresh" content="0; url=${target}" /></head><body><a href="${target}">${target}</a></body></html>\n`);
  }
  const urls = pages.filter((p) => !p.robots).map((p) => `  <url><loc>${p.canonical}</loc></url>`);
  write(path.join(DIST, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`);
  write(path.join(DIST, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`);
  return pages.length;
}

function checkLinks() {
  const broken = [];
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? walk(path.join(dir, d.name)) : d.name.endsWith(".html") ? [path.join(dir, d.name)] : []);
  for (const page of walk(DIST)) {
    const html = read(page);
    const refs = [...html.matchAll(/\s(?:href|src|poster)="([^"]+)"/g)].map((m) => m[1]);
    for (const m of html.matchAll(/\s(?:srcset|data-slides)="([^"]+)"/g)) refs.push(...m[1].split(",").map((s) => s.trim().split(" ")[0]));
    for (const ref of refs) {
      if (/^(?:[a-z]+:|\/\/|#|\$\{)/i.test(ref)) continue;
      const file = ref.split(/[?#]/)[0];
      if (file && !fs.existsSync(path.resolve(path.dirname(page), file))) broken.push(`${path.relative(DIST, page)} -> ${ref}`);
    }
  }
  return broken;
}

function serve(port = 8000) {
  const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".json": "application/json",
    ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".woff2": "font/woff2", ".mp4": "video/mp4", ".pdf": "application/pdf", ".xml": "application/xml" };
  http.createServer((req, res) => {
    let file = path.join(DIST, decodeURIComponent(req.url.split("?")[0]));
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    if (!fs.existsSync(file)) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  }).listen(port, () => console.log(`Serving dist/ on http://localhost:${port}`));
}

fs.rmSync(DIST, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, "public"), DIST, { recursive: true });
await buildAssets();
const count = buildPages();
const broken = checkLinks();
if (broken.length) {
  console.error(`Broken links:\n  ${broken.join("\n  ")}`);
  process.exit(1);
}
console.log(`Built ${count} pages into dist/`);
if (process.argv.includes("--serve")) serve();
