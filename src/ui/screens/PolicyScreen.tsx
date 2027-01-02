import { useEffect, useState, type MouseEvent } from 'react';
import config from '../../../site/config.json';
import { renderPage } from '../../../site/render.mjs';
import { dictValue, useI18n, type Lang } from '../../i18n';
import { BackBar } from '../components/ui';
import { useApp } from '../state';

const CONTENT = import.meta.glob<{ default: unknown }>('../../../site/content/*.mjs');
const load = (lang: Lang) => CONTENT[`../../../site/content/${lang}.mjs`]().then((m) => m.default);

/** The full privacy policy or the help page, the same texts as on the website. Works without internet. */
export function PolicyScreen({ page }: { page: 'privacy' | 'support' }) {
  const { t, lang } = useI18n();
  const { pop, push } = useApp();
  const [html, setHtml] = useState('');

  useEffect(() => {
    let live = true;
    const ui = { settings: dictValue(lang, 'settings'), camera: dictValue(lang, 'camera') };
    void load(lang).then((texts) => { if (live) setHtml(renderPage(page, lang, texts, ui, config, '#privacy')); });
    return () => { live = false; };
  }, [page, lang]);

  // the phone opens mail and web links itself; only the link to the policy stays inside the app
  const onClick = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest('a')?.getAttribute('href') !== '#privacy') return;
    e.preventDefault();
    push({ name: 'policy', page: 'privacy' });
  };

  return (
    <div className="safe-page mx-auto min-h-full max-w-[760px]">
      <BackBar title={t(page === 'privacy' ? 'settings.privacy' : 'settings.support')} onBack={pop} />
      {/* our own texts from site/content, nothing typed by users */}
      <div className="policy px-5 pb-8 pt-2 select-text" onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
