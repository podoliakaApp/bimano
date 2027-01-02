// The Privacy Policy and Support texts as HTML. One source for the web pages (scripts/build-site.mjs)
// and for the app's own screens (src/ui/screens/PolicyScreen.tsx), so the two never differ.
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const todo = (what) => `<mark>[${what}]</mark>`;

/** `t`: texts from site/content, `ui`: the app's own texts (button names), `config`: site/config.json. */
export function renderPage(page, lang, t, ui, config, privacyUrl) {
  const date = new Date(`${config.updated}T12:00:00Z`).toLocaleDateString(lang === 'en' ? 'en-GB' : lang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const values = {
    developer: config.developer ? esc(config.developer) : todo('developer name'),
    email: config.email ? `<a href="mailto:${esc(config.email)}">${esc(config.email)}</a>` : todo('contact email'),
    date, privacyUrl,
    settings: ui.settings.title, delete: ui.settings.deleteHistory, restore: ui.settings.restore,
    swap: ui.camera.swap, openSettings: ui.camera.openSettings,
  };
  const fill = (s) => s.replace(/\{(\w+)\}/g, (m, k) => {
    if (!(k in values)) throw new Error(`${lang}: unknown placeholder ${m}`);
    return values[k];
  });
  const block = (b) => (Array.isArray(b) ? `<ul>${b.map((x) => `<li>${fill(x)}</li>`).join('')}</ul>` : `<p>${fill(b)}</p>`);

  return page === 'privacy'
    ? `<p class="muted">Dactimo · ${fill(t.updated)}</p>
<section class="short"><h2>${t.contents}</h2>${block(t.privacy.short)}</section>
${t.privacy.sections.map(([h, blocks]) => `<h2>${h}</h2>\n${blocks.map(block).join('\n')}`).join('\n')}`
    : `<section class="short"><h2>${t.support.contact}</h2><p>${fill(t.support.intro)}</p></section>
<h2>${t.support.faq}</h2>
${t.support.items.map(([q, blocks]) => `<h3>${q}</h3>\n${blocks.map(block).join('\n')}`).join('\n')}`;
}
