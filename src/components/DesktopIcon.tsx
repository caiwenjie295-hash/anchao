import { useRef } from 'react';
import type { AppDefinition } from '../data/apps';
import { AppIcon } from './AppIcon';

interface DesktopIconProps {
  app: AppDefinition;
  onOpen: () => void;
  selected?: boolean;
  unread?: boolean;
  label?: string;
  onSelect?: () => void;
}

export function DesktopIcon({ app, onOpen, unread, label = app.title, selected = false, onSelect }: DesktopIconProps) {
  const pointerTypeRef = useRef('');
  return (
    <button
      type="button"
      className={`desktop-icon${selected ? ' desktop-icon--selected' : ''}`}
      data-unread={unread || undefined}
      aria-description={unread ? '母亲有新消息' : undefined}
      aria-pressed={selected}
      onPointerDown={(event) => { pointerTypeRef.current = event.pointerType; }}
      onDoubleClick={onOpen}
      onClick={(event) => {
        if (event.detail === 0 || pointerTypeRef.current === 'touch') onOpen();
        else onSelect?.();
        pointerTypeRef.current = '';
      }}
      aria-label={`打开 ${app.title}`}
      title={selected ? `${app.title}，已选中；双击打开` : `单击选择，双击打开 ${app.title}`}
    >
      <AppIcon app={app} />
      <span>{label}</span>
    </button>
  );
}
