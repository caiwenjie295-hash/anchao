import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { assetLoader } from '../../core/assetLoader';
import { EvidenceImage } from '../../components/EvidenceImage';
import { InvestigationShell } from '../../components/investigation/InvestigationShell';
import type { InvestigationAction } from '../../components/investigation/types';
import { StateManager, stateManager as defaultManager } from '../../core/stateManager';
import { useAppSelector } from '../../core/hooks/useAppSelector';
import { equalAct2BridgeSnapshot, selectAct2BridgeSnapshot } from '../../core/store/selectors';
import { ACT2_BRIDGE_ELDER_TARGETS, bridgeRectToPercentStyle } from '../../data/act2BridgePresentation';
import {
  bridgeAudio,
  bridgeElders,
  bridgeEvidence,
  bridgeResolution,
  bridgeScene,
} from '../../data/act2BridgeData';
import '../../act2/t02Bridge.css';
import { BridgeCinema, useBridgeCinema } from './BridgeCinema';

function reveal(element: HTMLElement | null, block: ScrollLogicalPosition = 'nearest') {
  if (!element) return;
  element.scrollIntoView?.({ block, behavior: 'instant' });
  element.focus({ preventScroll: true });
}

function EvidenceSlot({ assetId, caption }: { assetId: string; caption: string }) {
  if (assetLoader.isAvailable(assetId)) return <EvidenceImage assetId={assetId} caption={caption} />;
  return <span className="act2-bridge__evidence-slot" data-asset-id={assetId} role="img" aria-label={caption}>{caption}</span>;
}

export function BridgeInvestigation({ manager: injectedManager, onReturnDesktop }: { manager?: StateManager; onReturnDesktop?: () => void } = {}) {
  const wide = useBridgeCinema();
  const manager = injectedManager ?? defaultManager;
  const state = useAppSelector(manager, selectAct2BridgeSnapshot, equalAct2BridgeSnapshot);
  const bridge = state.modules.act2Research.bridge;
  const flags = state.game.flags;
  const isBridgeStage = state.modules.act2Research.stage === 'bridge';
  const heard = bridge.heardPhrase;
  const solved = flags.FLAG_A2_HEIBUMU_NAME_SOLVED === true;
  const hasLibraryLead = flags[bridgeResolution.flagId] === true;
  const oralProgress = heard || solved || hasLibraryLead;

  const [selectedElderId, setSelectedElderId] = useState<string | null>(() => (
    oralProgress ? bridgeElders.find((elder) => elder.isClueElder)?.id ?? null : null
  ));
  const [askedMountainIds, setAskedMountainIds] = useState<string[]>([]);
  const [sceneFailed, setSceneFailed] = useState(false);
  const [photoFeedback, setPhotoFeedback] = useState('');
  const replyRef = useRef<HTMLDivElement>(null);
  const conversationRef = useRef<HTMLElement>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const phraseRef = useRef<HTMLParagraphElement>(null);
  const previous = useRef({ selectedElderId, askedMountainIds, hasLibraryLead });

  useEffect(() => {
    manager.reconcileAct2BridgeProgress();
  }, [heard, solved, manager]);

  useLayoutEffect(() => {
    const last = previous.current;
    previous.current = { selectedElderId, askedMountainIds, hasLibraryLead };
    if (hasLibraryLead && !last.hasLibraryLead) reveal(phraseRef.current, 'start');
    else if (selectedElderId !== last.selectedElderId && conversationRef.current) {
      conversationRef.current.scrollTop = 0;
      // The next Tab should reach the question, not repeat all four portrait and list controls.
      if (wide) conversationRef.current.focus({ preventScroll: true });
    } else if (askedMountainIds !== last.askedMountainIds) reveal(replyRef.current);
  }, [selectedElderId, askedMountainIds, hasLibraryLead, wide]);

  if (!isBridgeStage) return null;

  const sceneImage = assetLoader.get('IMG_A2_T02_001')?.src;
  const selectedElder = bridgeElders.find((elder) => elder.id === selectedElderId) ?? null;
  const isClueElderSelected = selectedElder?.isClueElder === true;
  const selectElder = (elderId: string) => {
    setPreviewId(null);
    if (selectedElderId === elderId) {
      if (conversationRef.current) conversationRef.current.scrollTop = 0;
      conversationRef.current?.focus({ preventScroll: true });
      return;
    }
    setSelectedElderId(elderId);
    setPhotoFeedback('');
    manager.talkToAct2Elder(elderId);
  };

  // A restored oral clue also counts, even though the questions are local to this visit.
  const hasAsked = (elder: typeof bridgeElders[number]) =>
    askedMountainIds.includes(elder.id) || (elder.isClueElder && oralProgress);

  const askedMountain = selectedElder && hasAsked(selectedElder);

  const changeSpeaker = () => {
    const position = bridgeElders.findIndex((elder) => elder.id === selectedElderId);
    const others = [...bridgeElders.slice(position + 1), ...bridgeElders.slice(0, position)];
    const next = others.find((elder) => !hasAsked(elder)) ?? others[0];
    if (!next) return;
    selectElder(next.id);
    conversationRef.current?.focus({ preventScroll: true });
  };

  const askMountain = () => {
    if (!selectedElder || askedMountainIds.includes(selectedElder.id)) return;
    setAskedMountainIds([...askedMountainIds, selectedElder.id]);
  };

  const continueToLibrary = () => {
    if (manager.getState().game.flags[bridgeResolution.flagId] !== true) return;
    manager.setAct2Stage(bridgeResolution.nextStage);
  };

  const actions: InvestigationAction[] = hasLibraryLead ? [{
    actionId: 'A2_T02_TO_LIBRARY', kind: 'move', target: 'county-library', label: bridgeResolution.continueLabel,
    state: 'ready',
    reason: '沿老人提到的出处，去县志里核对这个称呼。',
    onActivate: continueToLibrary,
  }] : [];
  const chat = selectedElder && (
    <div className="act2-bridge__chat-lines">{selectedElder.chat.map((line) => <p key={line}>{line}</p>)}</div>
  );

  const prints = (
    <div className="act2-bridge__prints">
      <h3>随身照片 <span>点击放大</span></h3>
      {bridgeEvidence.map((item) => (
        <figure key={item.assetId}>
          <EvidenceSlot assetId={item.assetId} caption={item.name} />
          <figcaption>{item.name}</figcaption>
        </figure>
      ))}
    </div>
  );

  const ask = !askedMountain && (
    <button type="button" className="act2-bridge__ask" onClick={askMountain}>{bridgeScene.askMountainLabel}</button>
  );

  const reply = selectedElder && askedMountain && (
    <div ref={replyRef} className="act2-bridge__reply" tabIndex={-1} aria-label="关于鸡公岭的回答">
      {!wide && <h3>问起鸡公岭</h3>}
      {selectedElder.mountainReply.map((line) => <p key={line}>{line}</p>)}
      {!isClueElderSelected && <button className="act2-bridge__change" type="button" onClick={changeSpeaker}>换位老人问问</button>}
    </div>
  );

  const evidence = isClueElderSelected && askedMountain && (
    <details className="act2-bridge__evidence" key={oralProgress ? 'response-found' : 'photo-selection'} open={!oralProgress}>
      <summary>{wide && oralProgress ? '再看随身照片' : bridgeScene.evidencePanelTitle}</summary>
      <p>{oralProgress ? bridgeScene.evidencePanelHint : '选一张照片出示给老人，点击缩略图可放大。'}</p>
      <ul>{bridgeEvidence.map((item) => (
        <li key={item.assetId} className="act2-bridge__evidence-item">
          <div className="act2-bridge__evidence-copy"><strong>{item.name}</strong><span>{item.description}</span></div>
          <div className="act2-bridge__evidence-actions">
            <EvidenceSlot assetId={item.assetId} caption={item.name} />
            <button type="button" className="act2-bridge__show" aria-label={`出示${item.name}`} onClick={() => {
              manager.showAct2Evidence(item.assetId);
              setPhotoFeedback(oralProgress ? '老人已经说过那个称呼。' : '老人看着照片，想起了那个称呼。');
            }}>{wide ? '出示' : '出示照片'}</button>
          </div>
        </li>
      ))}</ul>
      {photoFeedback && <p className="act2-bridge__photo-feedback" role="status">{photoFeedback}</p>}
    </details>
  );

  const oral = isClueElderSelected && oralProgress && (
    <div className="act2-bridge__oral">
      <p className="act2-bridge__evidence-lead">{selectedElder.evidenceLead}</p>
      <p ref={phraseRef} tabIndex={-1} className="act2-bridge__phrase" aria-live="polite">“{bridgeAudio.phrase}”</p>
      <p className="act2-bridge__phrase-after" aria-live="polite">{selectedElder.phraseAfter}</p>
      <p className="act2-bridge__elder-remark">{bridgeResolution.elderRemark}</p>
      <button type="button" className="act2-bridge__replay" onClick={() => reveal(phraseRef.current, 'start')}>再看看老人原话</button>
    </div>
  );

  const resolution = hasLibraryLead && (
    <div className="act2-bridge__resolution" aria-live="polite">
      <h2 className="act2-bridge__entry-title">{bridgeResolution.entryTitle}</h2>
      <p className="act2-bridge__entry-body">{bridgeResolution.entryBody}</p>
      <p className="act2-bridge__entry-related">{bridgeResolution.entryRelated}</p>
    </div>
  );

  return (
    <InvestigationShell
      ariaLabel="桥头调查"
      className={wide ? 'investigation-shell--exploration scene-chrome bridge-cinema' :
        'investigation-shell--exploration investigation-shell--act2-field-notes investigation-shell--act2-spacious'}
      exitLabel={wide ? '返回桌面' : undefined}
      actLabel="第二幕 · 民俗疑问"
      locationLabel={bridgeScene.location}
      contextLabel={bridgeScene.title}
      objective="先听桥边闲谈，再问鸡公岭；带相关照片给老人看看。"
      helpText={wide ? '点选画面中的老人或下方名单。点击随身照片可以放大查看，选择出示才会把照片交给老人。' : '可以点照片中的人物，也可以用照片下方的名单。'}
      actions={actions}
      onExit={() => onReturnDesktop?.()}
    >
    <section className="act2-bridge" aria-label={bridgeScene.title}>
      <div className="act2-bridge__fieldbook">
        <aside className="act2-bridge__fieldbook-index" aria-label="桥头现场与人物索引">
          <figure className="act2-bridge__scene-record">
            <div className="act2-bridge__stage" role="group" aria-label="桥头照片与人物入口">
              {sceneImage && !sceneFailed
                ? <img className="act2-bridge__scene-image" src={sceneImage} alt="桥头休息区，四位老人坐在石凳旁" data-asset-id="IMG_A2_T02_001" onError={() => setSceneFailed(true)} />
                : <div className="act2-bridge__scene-fallback" role="img" aria-label="桥头照片暂时无法显示，仍可从下方名单选择老人"><span aria-hidden="true">桥</span><p>桥头照片暂时无法显示；可以从下方名单选择老人继续交谈。</p></div>}
              {!sceneFailed && sceneImage && bridgeElders.map((elder, index) => {
                const target = ACT2_BRIDGE_ELDER_TARGETS.find((item) => item.elderId === elder.id);
                if (!target) return null;
                const talked = bridge.talkedElderIds.includes(elder.id);
                const active = selectedElderId === elder.id;
                return <button
                  key={elder.id}
                  type="button"
                  className={`act2-bridge__elder${active ? ' act2-bridge__elder--active' : ''}`}
                  style={bridgeRectToPercentStyle(target.rect)}
                  aria-label={`${elder.name}，${talked ? '聊过了' : '还没聊'}`}
                  aria-pressed={active}
                  data-preview={previewId === elder.id || undefined}
                  onPointerEnter={() => setPreviewId(elder.id)}
                  onPointerLeave={() => setPreviewId(null)}
                  data-elder-id={elder.id}
                  data-image-rect={`${target.rect.x},${target.rect.y},${target.rect.width},${target.rect.height}`}
                  onClick={() => selectElder(elder.id)}
                >
                  {wide && <span className="bridge-cue" aria-hidden="true" data-name={elder.name} data-asked={hasAsked(elder) || undefined}>
                    {String(index + 1).padStart(2, '0')}
                  </span>}
                </button>;
              })}
            </div>
            <figcaption>{sceneFailed || !sceneImage ? '从下方名单选择' : '点图中的老人交谈'}</figcaption>
          </figure>
        </aside>

        <nav className="act2-bridge__elder-list" aria-label="从文字名单选择老人">
          {bridgeElders.map((elder, index) => {
            const talked = bridge.talkedElderIds.includes(elder.id);
            const active = selectedElderId === elder.id;
            const asked = hasAsked(elder);
            return (
              <button key={elder.id} type="button" className={active ? 'is-active' : ''}
                aria-pressed={active} aria-label={asked ? `${elder.name}，已问过鸡公岭` : talked ? `${elder.name}，已聊过` : elder.name}
                data-asked={asked || undefined} data-preview={previewId === elder.id || undefined}
                onPointerEnter={() => setPreviewId(elder.id)} onPointerLeave={() => setPreviewId(null)}
                onFocus={() => setPreviewId(elder.id)} onBlur={() => setPreviewId(null)}
                onClick={() => selectElder(elder.id)}>
                <span className="act2-bridge__index" aria-hidden="true">{asked ? '✓' : String(index + 1).padStart(2, '0')}</span>
                <span>{elder.name}</span>
              </button>
            );
          })}
        </nav>

        <article className="act2-bridge__fieldbook-page" aria-label="当前谈话与调查记录" ref={conversationRef} tabIndex={-1}>
          {wide ? (
            <BridgeCinema elder={selectedElder} chat={chat} ask={ask} reply={reply} oral={oral}
              evidence={evidence} prints={prints} resolution={resolution} />
          ) : <>
            {!selectedElder && (
              <section className="act2-bridge__dialogue act2-bridge__dialogue--empty" aria-label="桥边闲谈">
                <h2>桥边闲谈</h2>
                <p>{bridgeScene.intro}</p>
                <p className="act2-bridge__prompt">从照片或名单里选一位老人，打听鸡公岭。</p>
                {prints}
              </section>
            )}
            {selectedElder && (
              <section className="act2-bridge__dialogue" aria-live="polite" aria-label={`${selectedElder.name}的谈话`}>
                <header className="act2-bridge__dialogue-heading"><h2>{selectedElder.name}</h2></header>
                {isClueElderSelected && askedMountain ? (
                  <details className="act2-bridge__earlier"><summary>回看先前的闲谈</summary>{chat}</details>
                ) : chat}
                {ask}
                {reply}
                {evidence}
                {oral}
              </section>
            )}

            {resolution}
          </>}
        </article>
      </div>
    </section>
    </InvestigationShell>
  );
}
