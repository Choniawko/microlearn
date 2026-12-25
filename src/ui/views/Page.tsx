import type { ReactNode } from 'react';

export const Page = ({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) => (
  <div className="h-full overflow-y-auto overscroll-contain">
    <div className="mx-auto flex max-w-[1080px] flex-col gap-8 px-5 pt-[calc(20px+env(safe-area-inset-top))] pb-12">
      <header className="flex flex-wrap items-center justify-between gap-3"><h1 className="display text-[34px]">{title}</h1>{aside}</header>
      {children}
    </div>
  </div>
);
