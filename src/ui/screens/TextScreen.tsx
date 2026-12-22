import { BackBar } from '../components/ui';
import { useApp } from '../state';

export function TextScreen({ title, body }: { title: string; body: string }) {
  const { pop } = useApp();
  return (
    <div className="safe-page mx-auto min-h-full max-w-[760px]">
      <BackBar title={title} onBack={pop} />
      <p className="px-5 pb-8 pt-2 text-[17px] leading-relaxed text-ink-2 select-text">{body}</p>
    </div>
  );
}
