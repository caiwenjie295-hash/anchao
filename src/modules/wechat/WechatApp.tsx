import { useMotherReply } from './MotherReply';
import { MotherRequest } from '../../desktopAct1/motherRequest';
import { useContext, useEffect, useLayoutEffect, useRef, useState, type Ref } from 'react';
import { assetLoader } from '../../core/assetLoader';
import { EvidenceImage } from '../../components/EvidenceImage';
import { SpriteIcon } from '../../components/SpriteIcon';
import { eventBus, type EventBus } from '../../core/eventBus';
import { stateManager, type StateManager } from '../../core/stateManager';
import type { AppState } from '../../core/types';
import { useAppSelector } from '../../core/hooks/useAppSelector';
import { equalWechatSnapshot, selectWechatSnapshot } from '../../core/store/selectors';
import {
  MOM_CONTACT_ID,
  MOM_TRIGGERED_FLAG, MOM_READ_FLAG, XIAOA_MISSING_KNOWN_FLAG, motherTurn, conversationTurns,
  SELF_CONTACT_ID,
  contactById,
  getConversationMessages,
  getLatestMessage,
  getUnreadCount,
  visibleContacts,
  type WechatMessage,
} from '../../data/wechatData';
import { AvatarSprite } from '../../components/SpriteIcon';
import '../../sprites.css';

const messageKindLabel = (message: WechatMessage): string => {
  if (message.kind === 'image') return '[图片]';
  if (message.kind === 'file') return '[文件]';
  if (message.kind === 'voice') return '[语音]';
  if (message.kind === 'system') return '[系统消息]';
  return message.content;
};

const timeLabel = (timestamp: string): string => new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(timestamp));
const isWechatActive = (state: AppState) => state.desktop.activeAppId === 'wechat';

function Avatar({ contactId, compact = false }: { contactId: string; compact?: boolean }) {
  const contact = contactById.get(contactId);
  if (!contact) return null;
  return <span className={`wechat-avatar${compact ? ' wechat-avatar--compact' : ''}`} data-asset-id={contact.avatarAssetId} aria-hidden="true"><AvatarSprite assetId={contact.avatarAssetId} /></span>;
}

function MessageBubble({ message, unreadRef }: { message: WechatMessage; unreadRef?: Ref<HTMLDivElement> }) {
  const isSelf = message.senderId === SELF_CONTACT_ID;
  const className = `wechat-message wechat-message--${isSelf ? 'self' : 'contact'} wechat-message--${message.kind}`;
  const content = message.kind === 'voice' ? `${message.content} · ${message.durationSeconds}″` : message.content;
  const hasImage = message.kind === 'image' && message.assetId !== null && assetLoader.isAvailable(message.assetId);
  const [placeholderOpen, setPlaceholderOpen] = useState(false);
  const placeholderTriggerRef = useRef<HTMLButtonElement>(null);
  const placeholderDialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = placeholderDialogRef.current;
    if (!placeholderOpen || !dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLButtonElement>('button')?.focus();
    return () => {
      if (dialog.open) dialog.close();
      placeholderTriggerRef.current?.focus();
    };
  }, [placeholderOpen]);
  return (
    <div className={className} ref={unreadRef}>
      {!isSelf && <Avatar contactId={message.senderId} compact />}
      <div className="wechat-message__body" data-asset-id={message.assetId ?? undefined}>
        {hasImage && <EvidenceImage assetId={message.assetId!} caption={message.content} />}
        {message.kind === 'image' && !hasImage && <button ref={placeholderTriggerRef} type="button" className="wechat-message__placeholder-image" aria-label={`查看图片说明：${message.content}`} onClick={() => setPlaceholderOpen(true)}><SpriteIcon name="file-image" /><span>查看图片 · 本地资源空位</span></button>}
        {message.kind === 'file' && <span className="wechat-message__asset-icon" aria-hidden="true"><SpriteIcon name="file-document" /></span>}
        {message.kind === 'voice' && <span className="wechat-message__asset-icon" aria-hidden="true">◖</span>}
        <span>{content}</span>
      </div>
      {placeholderOpen && <dialog ref={placeholderDialogRef} className="wechat-image-placeholder" aria-label={message.content} onCancel={(event) => { event.preventDefault(); setPlaceholderOpen(false); }} onClick={(event) => { if (event.target === event.currentTarget) setPlaceholderOpen(false); }}>
          <header><strong>{message.content}</strong><button type="button" aria-label="关闭图片" onClick={() => setPlaceholderOpen(false)}>关闭 ×</button></header>
          <div className="wechat-image-placeholder__card" data-asset-id={message.assetId ?? undefined}><span aria-hidden="true"><SpriteIcon name="file-image" /></span><p>{message.content}</p><small>{message.assetId} · 本地图片资源空位</small><p>此处保留可替换图片位置；当前版本未加载外部图片。</p></div>
      </dialog>}
    </div>
  );
}

export function WechatApp({ manager = stateManager, bus = eventBus }: { manager?: StateManager; bus?: EventBus }) {
  const state = useAppSelector(manager, selectWechatSnapshot, equalWechatSnapshot);
  const firstAct = useAppSelector(manager, (snapshot) => snapshot.game.act === 1);
  const active = useAppSelector(manager, isWechatActive);
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const [viewingHistory, setViewingHistory] = useState(false);
  const request = useContext(MotherRequest);
  useLayoutEffect(() => {
    if (!request || !active || !state.game.flags[MOM_TRIGGERED_FLAG]) return;
    setSelectedContactId(MOM_CONTACT_ID);
    setViewingHistory(false);
    request.consume();
  }, [request, active, state.game.flags]);
  const conversationRef = useRef<HTMLButtonElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (selectedContactId && backRef.current?.offsetWidth) backRef.current.focus();
  }, [selectedContactId]);
  const messagesRef = useRef<HTMLDivElement>(null);
  const unreadRef = useRef<HTMLDivElement>(null);
  const selectedContact = selectedContactId ? contactById.get(selectedContactId) : undefined;
  const messages = selectedContactId ? getConversationMessages(selectedContactId, state.game) : [];
  const turn = motherTurn(state.game);
  const talking = firstAct && selectedContactId === MOM_CONTACT_ID && !!state.game.flags[MOM_READ_FLAG]
    && !state.game.flags[XIAOA_MISSING_KNOWN_FLAG];
  const { next, advance } = useMotherReply(manager, turn, talking && active && !viewingHistory);
  const unreadId = talking && turn === conversationTurns.length ? messages.at(-1)?.id : selectedContactId === MOM_CONTACT_ID && getUnreadCount(MOM_CONTACT_ID, state.game) > 0
    ? messages.find((message) => message.senderId === MOM_CONTACT_ID && message.unlockCondition.includes(MOM_TRIGGERED_FLAG))?.id
    : undefined;
  const latestId = messages.at(-1)?.id;

  const showLatest = () => {
    const area = messagesRef.current;
    if (area) area.scrollTop = area.scrollHeight;
  };

  useLayoutEffect(() => {
    if (!viewingHistory) showLatest();
  }, [selectedContactId, latestId, viewingHistory, talking]);

  useEffect(() => {
    const area = messagesRef.current;
    const unread = unreadRef.current;
    if (!firstAct || !active || !unreadId || !area || !unread || viewingHistory) return;
    const acknowledge = () => {
      if (!document.hidden && manager.getState().desktop.activeAppId === 'wechat') bus.emit('chat:opened', { contactId: MOM_CONTACT_ID });
    };
    if (typeof IntersectionObserver === 'undefined') {
      acknowledge();
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= .25)) {
        acknowledge();
      }
    }, { root: area, threshold: .25 });
    observer.observe(unread);
    const refresh = () => { observer.disconnect(); observer.observe(unread); };
    document.addEventListener('visibilitychange', refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      observer.disconnect();
    };
  }, [active, firstAct, bus, manager, unreadId, viewingHistory]);

  const openConversation = (contactId: string) => {
    setSelectedContactId(contactId);
    setViewingHistory(false);
    if (contactId === selectedContactId) showLatest();
    if (contactId !== MOM_CONTACT_ID) bus.emit('chat:opened', { contactId });
  };

  const toggleHistory = () => {
    const messageArea = messagesRef.current;
    if (!messageArea) return;
    messageArea.scrollTop = viewingHistory ? messageArea.scrollHeight : 0;
    setViewingHistory(!viewingHistory);
  };

  return (
    <section className="wechat-app" aria-label="微信">
      <nav className="wechat-list" aria-label="会话列表">
        <div className="wechat-list__header"><h2>微信</h2><span aria-hidden="true">＋</span></div>
        <div className="wechat-list__items">
          {visibleContacts.map((contact) => {
            const latest = getLatestMessage(contact.id, state.game);
            const unreadCount = getUnreadCount(contact.id, state.game);
            return (
              <button
                type="button"
                key={contact.id}
                ref={selectedContactId === contact.id ? conversationRef : undefined}
                className={`wechat-conversation${selectedContactId === contact.id ? ' wechat-conversation--selected' : ''}`}
                onClick={() => openConversation(contact.id)}
                aria-current={selectedContactId === contact.id ? 'page' : undefined}
              >
                <Avatar contactId={contact.id} />
                <span className="wechat-conversation__copy">
                  <span className="wechat-conversation__top"><strong>{contact.name}</strong>{latest && <time>{timeLabel(latest.timestamp)}</time>}</span>
                  <span className="wechat-conversation__preview">{latest ? messageKindLabel(latest) : ''}</span>
                </span>
                {unreadCount > 0 && <span className="wechat-unread" aria-label={`${unreadCount} 条未读消息`}>{unreadCount}</span>}
              </button>
            );
          })}
        </div>
      </nav>
      <section className="wechat-chat" aria-live="polite" aria-label={selectedContact ? `${selectedContact.name} 的会话` : '未选择会话'}>
        {selectedContact ? (
          <>
            <header className="wechat-chat__header">
              {firstAct && <button ref={backRef} type="button" className="wechat-chat__back" aria-label="返回会话列表" onClick={() => {
                const previous = conversationRef.current;
                setSelectedContactId(null);
                requestAnimationFrame(() => previous?.focus());
              }}>‹ 返回</button>}
              <h3>{next?.from === 'mom' ? '对方正在输入…' : selectedContact.name}</h3>{(viewingHistory || messages.length > 4) && <button type="button" className="wechat-chat__history-button" onClick={toggleHistory}>{viewingHistory ? unreadId ? '查看新消息 ↓' : '回到最新消息 ↓' : '查看更早消息 ↑'}</button>}</header>
            <div ref={messagesRef} className="wechat-chat__messages" onLoadCapture={() => { if (!viewingHistory) showLatest(); }} onScroll={(event) => {
              const area = event.currentTarget;
              if (area.scrollHeight > area.clientHeight) setViewingHistory(area.scrollTop + area.clientHeight < area.scrollHeight - 16);
            }}>
              {messages.map((message) => <MessageBubble key={message.id} message={message} unreadRef={message.id === unreadId ? unreadRef : undefined} />)}
              {selectedContactId === 'CONTACT_A1_A_002' && state.modules.act2Research.stage === 'tales' && state.game.flags.FLAG_A2_TRANSFER_RULE_INFERRED === true && <div className="wechat-school-transition"><p>小月的消息停在这里。</p><button type="button" onClick={() => manager.enterAct2School()}>回高中看看</button></div>}
            </div>
            <div className="wechat-chat__composer" aria-label="消息输入区域" data-reply={talking || undefined}>
              {talking ? viewingHistory ?
                <button type="button" className="wechat-send" onClick={toggleHistory}>回到对话 ↓</button>
                : next?.from === 'self' ? <>
                  <span className="wechat-draft">{next.text}</span>
                  <button className="wechat-send" type="button" aria-label="发送" title="回车发送"
                    onClick={advance}>发送 <kbd>↵</kbd></button>
                </> : <span className="wechat-wait">{next ? '正在输入…' : ''}</span>
                : <><span aria-hidden="true">⌕</span><span aria-hidden="true">☺</span></>}
            </div>
          </>
        ) : (
          <div className="wechat-chat__empty">从左侧选择一位联系人</div>
        )}
      </section>
    </section>
  );
}
