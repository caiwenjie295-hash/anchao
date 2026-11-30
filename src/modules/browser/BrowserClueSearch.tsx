import type { ReactNode } from 'react';

export function BrowserSearchRecovery({ children, label, onRecover }: {
  children: ReactNode;
  label: string;
  onRecover: () => void;
}) {
  return <aside className="browser-search-recovery" aria-label="继续搜索">
    <p>{children}</p>
    <button type="button" onClick={onRecover}>{label}</button>
  </aside>;
}
