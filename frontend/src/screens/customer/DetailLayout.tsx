import type { ReactNode } from 'react';

type Props = { summary: ReactNode; children: ReactNode; action: ReactNode };

export function DetailLayout({ summary, children, action }: Props) {
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto lg:px-6 lg:py-6">
        <div className="mx-auto grid max-w-[1240px] items-start lg:grid-cols-[minmax(20rem,36%)_minmax(0,1fr)] lg:gap-6">
          <div className="min-w-0 lg:sticky lg:top-0 lg:overflow-hidden lg:rounded-3xl lg:border lg:border-[var(--ls-border)] lg:bg-[var(--ls-surface)] lg:shadow-sm">
            {summary}
            <div className="hidden p-5 lg:block">{action}</div>
          </div>
          <div className="min-w-0 pb-6 lg:rounded-3xl lg:border lg:border-[var(--ls-border)] lg:bg-[var(--ls-surface)]">
            {children}
          </div>
        </div>
      </div>
      <div className="shrink-0 border-t border-[var(--ls-border)] bg-[var(--ls-surface)] p-3 lg:hidden">
        {action}
      </div>
    </>
  );
}
