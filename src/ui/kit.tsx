import { useEffect, useRef, type ReactNode } from 'react';

const ICONS = {
  feed: 'M5 4h14v11H5zM7 18h10M9 21h6',
  map: 'M6 6.5a2 2 0 1 0 0-.01M18 6.5a2 2 0 1 0 0-.01M12 18.5a2 2 0 1 0 0-.01M7 8l4 8M17 8l-4 8M8 6h8',
  progress: 'M4 20V11M10 20V5M16 20v-7M4 20h17',
  library: 'M5 4v16M10 4v16M14.5 4.5l5 15M5 20h5',
  save: 'M6 4h12v16l-6-4.5L6 20z',
  hard: 'M12 3.5l9 16H3zM12 10v4.5M12 17v.4',
  explain: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.6c.8.7 1.3 1.5 1.3 2.4h5c0-.9.5-1.7 1.3-2.4A6 6 0 0 0 12 3z',
  check: 'M4.5 12.5l5 5L20 6.5',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  close: 'M6 6l12 12M18 6L6 18',
  up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6',
  cross: 'M6 6l12 12M18 6L6 18',
} as const;
export type IconName = keyof typeof ICONS;

export const Icon = ({ name, size = 24, filled }: { name: IconName; size?: number; filled?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={name === 'more' ? 3.4 : 2.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={ICONS[name]} /></svg>
);

/** Arkusz wysuwany od dołu. Natywny <dialog> daje pułapkę fokusu, Esc i tło. */
export function Sheet({ title, onClose, children, palette }: { title: string; onClose: () => void; children: ReactNode; palette?: string | undefined }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog ref={ref} className="sheet" data-palette={palette ?? 'slate'} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="flex max-h-[86dvh] flex-col">
        <header className="flex items-start justify-between gap-3 px-5 pt-5 pb-2">
          <h2 className="display text-[22px]">{title}</h2>
          <button type="button" className="-mt-2 -mr-2 grid size-11 shrink-0 place-items-center" onClick={onClose} aria-label="Zamknij"><Icon name="close" /></button>
        </header>
        <div className="flex flex-col gap-6 overflow-y-auto overscroll-contain px-5 pb-[calc(24px+env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </dialog>
  );
}

export const Section = ({ title, children, note }: { title: string; children: ReactNode; note?: string }) => (
  <section className="flex flex-col gap-3">
    <h3 className="text-[17px] font-bold">{title}</h3>
    {note && <p className="-mt-2 text-[15px] text-soft">{note}</p>}
    {children}
  </section>
);

export const Meter = ({ label, value, hint }: { label: string; value: number; hint?: string }) => (
  <div>
    <div className="flex justify-between gap-3 text-[15px]"><span className="font-semibold">{label}</span><span className="tabular-nums">{Math.round(value * 100)}%</span></div>
    <div className="mt-1 h-2 overflow-hidden rounded-full bg-(--line)" role="meter" aria-label={label} aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-ink" style={{ width: `${value * 100}%` }} />
    </div>
    {hint && <p className="mt-1 text-[14px] text-soft">{hint}</p>}
  </div>
);
