import { useEffect, useRef, useState } from 'react';
import { useInvestigationProgress } from '../components/InvestigationProgressContext';
import { AvatarSprite } from '../components/SpriteIcon';
import { AppIcon } from '../components/AppIcon';
import type { AppState } from '../core/types';
import { appById } from '../data/apps';
import { contactById, getConversationMessages, MOM_CONTACT_ID, MOM_TRIGGERED_FLAG } from '../data/wechatData';
import { feedback } from '../media/desktopAct1Sound';

export function Ideas({ active }: { active: boolean }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const progress = useInvestigationProgress();
  useEffect(() => {
    if (!active) return;
    const shortcut = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.key.toLowerCase() !== 'h') return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable], [role="textbox"]')) return;
      if (document.querySelector('[aria-modal="true"], dialog[open]')) return;
      trigger.current?.click();
    };
    document.addEventListener('keydown', shortcut);
    return () => document.removeEventListener('keydown', shortcut);
  }, [active]);
  return <button className="desk-ideas" ref={trigger} aria-keyshortcuts="H" aria-label="找思路，打开调查进度" title="打开调查进度 (H)"
    onClick={event => progress?.openProgress(event.currentTarget)}><kbd>H</kbd><span>找思路</span></button>;
}

export function DeskNotice({ state, active, unread, openMother, openPhotos }: {
  state: AppState; active: boolean; unread: boolean; openMother: () => void; openPhotos: () => void;
}) {
  const { scene } = state.modules;
  const imported = !scene.journeyStarted && !scene.currentSceneId && scene.capturedPhotoIds.length > 0 && state.game.phase === 'I';
  const kind = unread ? 'mother' : imported ? 'photos' : null;
  const [dismissed, setDismissed] = useState<typeof kind>(null);
  useEffect(() => { if (!kind) setDismissed(null); }, [kind]);
  const visible = active && kind !== dismissed && kind;
  useEffect(() => {
    if (!visible) return;
    // The sound layer attaches in the parent's effect when the journey ends.
    const chime = window.setTimeout(() => feedback('message'), 0);
    const timeout = window.setTimeout(() => setDismissed(visible), 10_000);
    return () => {
      window.clearTimeout(chime);
      window.clearTimeout(timeout);
    };
  }, [visible]);
  if (!visible) return null;
  const mother = kind === 'mother';
  const preview = mother ? getConversationMessages(MOM_CONTACT_ID, state.game)
    .find(item => item.senderId === MOM_CONTACT_ID && item.unlockCondition.includes(MOM_TRIGGERED_FLAG))?.content.split('。', 1)[0] : null;
  return <aside className="desk-notice" aria-live="polite">
    <button data-open-app className="desk-notice-content" onClick={() => {
      setDismissed(kind);
      if (mother) openMother();
      else openPhotos();
    }}>
      {mother ? <AvatarSprite assetId={contactById.get(MOM_CONTACT_ID)!.avatarAssetId} /> : <AppIcon app={appById.photos} />}
      <span><small>{mother ? '微信' : '资源管理器'}</small><strong>{mother ? '母亲' : '照片已导入'}</strong>
        <span>{mother ? (preview ? `${preview}…` : '收到一条新消息') : `查看带回的 ${scene.capturedPhotoIds.length} 张照片`}</span>
      </span>
    </button>
    <button className="desk-dismiss" aria-label="关闭通知" onClick={() => setDismissed(kind)}>×</button>
  </aside>;
}
