import { useEffect, type ReactNode } from 'react';
import { mountSiteSound } from '../../../media/siteSound';
import './escape.css';

export function Act4Escape({ stage, blockId, pageIndex, pageCount, children }: {
  stage: string; blockId: string; pageIndex: number; pageCount: number; children: ReactNode;
}) {
  useEffect(() => {
    if (stage === 'T09' && document.documentElement.clientWidth > 0 && typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.showModal === 'function') {
      return mountSiteSound();
    }
  }, [stage]);

  return <div className="a4-escape" data-escape-block={blockId} data-escape-page={pageIndex + 1}
    data-escape-count={pageCount}>{children}</div>;
}
