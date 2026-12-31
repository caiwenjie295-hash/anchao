import type { ReactNode } from 'react';
import type { AppId, DesktopState } from '../core/types';
import { apps } from '../data/apps';
import { AppIcon } from './AppIcon';

interface TaskbarProps {
  desktop: DesktopState;
  onAppClick: (appId: AppId) => void;
  time: Date;
  chapterNavigation?: ReactNode;
  desk?: { left: ReactNode; help: ReactNode; date: string; time: string; unread: boolean };
}

export function Taskbar({ desktop, onAppClick, time, chapterNavigation, desk }: TaskbarProps) {
  return (
    <footer className="taskbar" aria-label="任务栏">
      {desk?.left}
      <div className="taskbar__apps">
        {apps.map((app) => {
          const title = desk && app.appId === 'notepad' ? '随记' : app.title;
          const windowState = desktop.windows[app.appId];
          const opened = windowState.status !== 'closed';
          const active = desktop.activeAppId === app.appId && windowState.status !== 'minimized';
          const unread = desk?.unread && app.appId === 'wechat';
          return <button key={app.appId}
            data-minimized={desk && windowState.status === 'minimized' || undefined}
            data-unread={unread || undefined}
            className={`taskbar__app${opened ? ' taskbar__app--open' : ''}${active ? ' taskbar__app--active' : ''}`}
            onClick={() => onAppClick(app.appId)}
            aria-label={`${opened ? '切换到' : '打开'} ${title}`}
            aria-description={unread ? '母亲有新消息' : undefined}
            title={desk ? title : undefined}
          ><AppIcon app={app} compact /></button>;
        })}
      </div>
      <div className="taskbar__system-area">
        {desk?.help}
        {desk && chapterNavigation}
        <div className="taskbar__system" aria-label="系统时间">
          <span>{desk?.time ?? new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }).format(time)}</span>
          <span>{desk?.date ?? new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit' }).format(time)}</span>
        </div>
        {!desk && chapterNavigation}
      </div>
    </footer>
  );
}
