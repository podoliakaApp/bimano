// Builds the public Privacy Policy and Support pages (6 languages) into docs/, ready for GitHub Pages.
// Texts: site/content/*.mjs. Developer name, contact email and date: site/config.json. Run: npm run site
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'docs');
const config = JSON.parse(readFileSync(join(root, 'site/config.json'), 'utf8'));
const LANGS = { en: 'English', fr: 'Français', de: 'Deutsch', es: 'Español', uk: 'Українська', ru: 'Русский' };

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const todo = (what) => `<mark>[${what}]</mark>`;
const developer = config.developer ? esc(config.developer) : todo('developer name');
const email = config.email ? `<a href="mailto:${esc(config.email)}">${esc(config.email)}</a>` : todo('contact email');

const css = `
:root{--ink:#24201c;--ink2:#6b645b;--paper:#f4f3ef;--card:#fffefa;--line:#e7e2d8;--brand:#c30e52;color-scheme:light dark}
@media (prefers-color-scheme:dark){:root{--ink:#f2f1ec;--ink2:#a9aba5;--paper:#191b1a;--card:#202423;--line:#313533;--brand:#f396b5}}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font:17px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;overflow-wrap:break-word}
.page{max-width:720px;margin:0 auto;padding:24px 20px 56px}
header{display:flex;flex-wrap:wrap;align-items:center;gap:8px 20px}
.logo{display:flex;align-items:center;gap:10px;margin-right:auto;font-weight:700;font-size:19px;color:var(--ink);text-decoration:none}
.logo img{width:36px;height:36px}
a{color:var(--brand);text-underline-offset:3px}
header nav{display:flex;flex-wrap:wrap;gap:0 18px}
header nav a,.langs a{display:inline-block;padding:8px 0}
[aria-current]{color:var(--ink);font-weight:600;text-decoration:none}
h1{font-size:clamp(25px,6.8vw,34px);line-height:1.2;margin:32px 0 4px;letter-spacing:-.02em;text-wrap:balance}
h2{font-size:22px;line-height:1.3;margin:36px 0 8px}
h3{font-size:18px;line-height:1.35;margin:24px 0 4px}
p{margin:0 0 12px}ul{margin:0 0 12px;padding-left:22px}li{margin:4px 0}
.muted{color:var(--ink2);font-size:15px}
.short{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:18px 22px 10px;margin-top:22px}
.short h2{margin-top:0}
mark{background:#ffe08a;color:#24201c;padding:0 4px}
footer{margin-top:48px;border-top:1px solid var(--line);padding-top:12px}
.langs{display:flex;flex-wrap:wrap;gap:0 18px;font-size:15px}
`;

/** Folder of a page relative to docs/: English lives at the top, other languages in their own folder. */
const path = (lang, page) => (lang === 'en' ? `${page}/` : `${lang}/${page}/`);

async function build(lang) {
  const t = (await import(`../site/content/${lang}.mjs`)).default;
  const ui = (await import(`../src/i18n/locales/${lang}.ts`)).default; // button names exactly as in the app
  const up = lang === 'en' ? '../' : '../../';
  const date = new Date(`${config.updated}T12:00:00Z`).toLocaleDateString(lang === 'en' ? 'en-GB' : lang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const values = {
    developer, email, date, privacyUrl: '../privacy/',
    settings: ui.settings.title, delete: ui.settings.deleteHistory, restore: ui.settings.restore,
    swap: ui.camera.swap, openSettings: ui.camera.openSettings,
  };
  const fill = (s) => s.replace(/\{(\w+)\}/g, (m, k) => {
    if (!(k in values)) throw new Error(`${lang}: unknown placeholder ${m}`);
    return values[k];
  });
  const block = (b) => (Array.isArray(b) ? `<ul>${b.map((x) => `<li>${fill(x)}</li>`).join('')}</ul>` : `<p>${fill(b)}</p>`);

  const bodies = {
    privacy: `<h1>${t.privacyTitle}</h1>
<p class="muted">Dactimo · ${fill(t.updated)}</p>
<section class="short"><h2>${t.contents}</h2>${block(t.privacy.short)}</section>
${t.privacy.sections.map(([h, blocks]) => `<h2>${h}</h2>\n${blocks.map(block).join('\n')}`).join('\n')}`,
    support: `<h1>${t.supportTitle}</h1>
<section class="short"><h2>${t.support.contact}</h2><p>${fill(t.support.intro)}</p></section>
<h2>${t.support.faq}</h2>
${t.support.items.map(([q, blocks]) => `<h3>${q}</h3>\n${blocks.map(block).join('\n')}`).join('\n')}`,
  };

  for (const page of ['privacy', 'support']) {
    const link = (p, label) => `<a href="../${p}/"${p === page ? ' aria-current="page"' : ''}>${label}</a>`;
    const title = page === 'privacy' ? t.privacyTitle : t.supportTitle;
    const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Dactimo</title>
<meta name="description" content="${page === 'privacy' ? t.description : t.supportDescription}">
<link rel="icon" href="${up}icon.svg" type="image/svg+xml">
${Object.keys(LANGS).map((l) => `<link rel="alternate" hreflang="${l}" href="${up}${path(l, page)}">`).join('\n')}
<style>${css}</style>
</head>
<body>
<div class="page">
<header><a class="logo" href="../support/"><img src="${up}icon.svg" alt="">Dactimo</a><nav>${link('support', t.supportTitle)}${link('privacy', t.privacyTitle)}</nav></header>
<main>
${bodies[page]}
</main>
<footer class="langs">${Object.entries(LANGS).map(([l, name]) => `<a lang="${l}" href="${up}${path(l, page)}"${l === lang ? ' aria-current="true"' : ''}>${name}</a>`).join('')}</footer>
</div>
</body>
</html>
`;
    const dir = join(out, path(lang, page));
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), html);
  }
}

mkdirSync(out, { recursive: true });
for (const lang of Object.keys(LANGS)) await build(lang);
copyFileSync(join(root, 'public/favicon.svg'), join(out, 'icon.svg'));
writeFileSync(join(out, '.nojekyll'), '');
writeFileSync(join(out, 'index.html'), '<!doctype html><html lang="en"><meta charset="utf-8"><title>Dactimo</title><meta http-equiv="refresh" content="0; url=support/"><a href="support/">Dactimo support</a></html>\n');
console.log('[site] 12 pages written to docs/');
for (const k of ['developer', 'email']) if (!config[k]) console.warn(`[site] site/config.json: "${k}" is empty, the pages show a yellow placeholder. Do not publish yet.`);
