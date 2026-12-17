import { useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { bridgeScene, type bridgeElders } from '../../data/act2BridgeData';
import '../../act2/bridgeCinema.css';

// Keep the same shell and controller when resizing. The chapter menu mounts into its header.
export function useBridgeCinema() {
  const [query] = useState(() => typeof window === 'undefined' ? undefined : window.matchMedia?.('(min-width: 960px) and (min-height: 630px)'));
  return useSyncExternalStore(
    (update) => {
      query?.addEventListener?.('change', update);
      return () => query?.removeEventListener?.('change', update);
    },
    () => query?.matches ?? false,
    () => false,
  );
}

type Elder = typeof bridgeElders[number];

function ConversationHistory({ elder, includeReply }: { elder: Elder; includeReply: boolean }) {
  const history = useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" className="bridge-history-link" aria-haspopup="dialog"
      onClick={() => history.current?.showModal()}>回看交谈</button>
    <dialog className="bridge-history" ref={history} aria-label={elder.name + '的交谈记录'}>
      <header>
        <h2>{elder.name}</h2>
        <button type="button" onClick={() => history.current?.close()}>关闭</button>
      </header>
      {elder.chat.map(line => <p key={line}>{line}</p>)}
      {includeReply && <>
        <h3>问起鸡公岭</h3>
        {elder.mountainReply.map(line => <p key={line}>{line}</p>)}
      </>}
    </dialog>
  </>;
}

interface CinemaProps {
  elder: Elder | null;
  chat: ReactNode;
  ask: ReactNode;
  reply: ReactNode;
  oral: ReactNode;
  evidence: ReactNode;
  prints: ReactNode;
  resolution: ReactNode;
}

/** One beat of speech at a time. Earlier lines can be revisited without replaying an action. */
export function BridgeCinema({ elder, chat, ask, reply, oral, evidence, prints, resolution }: CinemaProps) {
  return <>
    {elder ? (
      <section className="act2-bridge__dialogue" key={elder.id} aria-live="polite" aria-label={elder.name + '的谈话'}>
        <header className="act2-bridge__dialogue-heading">
          <h2>{elder.name}</h2>
          {reply && <ConversationHistory elder={elder} includeReply={!!oral} />}
        </header>
        {oral || reply || <>{chat}{ask}</>}
      </section>
    ) : (
      <section className="act2-bridge__dialogue act2-bridge__dialogue--empty" aria-label="桥边闲谈">
        <h2>桥边闲谈</h2>
        <p>{bridgeScene.intro}</p>
        <p className="act2-bridge__prompt">选一位老人，打听鸡公岭</p>
      </section>
    )}
    <aside className="bridge-materials" aria-label="随身材料">
      {evidence}
      {resolution || (!evidence && prints)}
    </aside>
  </>;
}
