import type { ReactNode } from 'react';

export function BrowserClueSearch({ question, children }: { question: string; children: ReactNode }) {
  return <section className="browser-clue-search" aria-label="线索搜索">
    <h2>{question}</h2>
    <div className="browser-clue-search__actions">{children}</div>
  </section>;
}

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
