import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { InvestigationAction } from '../../components/investigation/types';

// Use directions visible from the current photograph. Never name undiscovered evidence.
const directionLabels: Record<string, string> = {
  LENS_A3_T00_002: '前往县城',
  LENS_A3_T00_003: '前往山脚',
  LENS_A3_T00_004: '沿坡上山',
  LENS_A3_T00_005: '靠近电缆',
  LENS_A3_T00_006: '回到洞口',
  LENS_A3_T00_007: '进洞避雨',
  LENS_A3_T00_008: '再访石庙',
  LENS_A3_T00_009: '沿路下山',
  LENS_A3_T00_010: '靠近水痕',
  LENS_A3_T00_011: '沿沟上行',
  LENS_A3_T00_012: '沿旧路前行',
  LENS_A3_T01_002: '靠近右柱',
  LENS_A3_T01_003: '仔细查看',
  LENS_A3_T01_004: '走到门边',
  LENS_A3_T01_005: '跟上小月',
  LENS_A3_T01_006: '进入操场',
  LENS_A3_T02_002: '走到教室门口',
  LENS_A3_T02_003: '走进教室',
  LENS_A3_T02_004: '靠近黑板',
  LENS_A3_T02_005: '抬头看看',
  LENS_A3_T02_006: '回到走廊',
  LENS_A3_T03_001: '沿走廊前行',
  LENS_A3_T03_002: '走近房门',
  LENS_A3_T03_003: '俯身查看',
  LENS_A3_T03_004: '走到下一扇门',
  LENS_A3_T03_005: '走到走廊尽头',
  LENS_A3_T03_006: '沿楼梯下行',
  LENS_A3_T04_002: '走进档案室',
  LENS_A3_T04_003: '靠近书架',
  LENS_A3_T04_004: '蹲下看看',
  LENS_A3_T04_005: '凑近查看',
  LENS_A3_T04_006: '回到走廊',
  LENS_A3_T05_002: '走进广播室',
  LENS_A3_T05_003: '走到桌边',
  LENS_A3_T05_004: '蹲下看看',
  LENS_A3_T05_005: '凑近查看',
  LENS_A3_T05_006: '回到走廊',
  LENS_A3_T06_002: '走进厨房',
  LENS_A3_T06_003: '走到灶边',
  LENS_A3_T06_004: '俯身查看',
  LENS_A3_T06_005: '抬头看看',
  LENS_A3_T06_006: '走到尽头',
  LENS_A3_T06_007: '凑近查看',
  LENS_A3_T06_008: '沿楼梯上行',
  LENS_A3_T07_002: '走到拐角',
  LENS_A3_T07_003: '靠近消防栓',
  LENS_A3_T07_004: '转向小月',
  LENS_A3_T07_005: '蹲下看看',
  LENS_A3_T07_006: '靠近缝隙',
  LENS_A3_T07_007: '凑近查看',
  LENS_A3_T07_008: '走向出口',
};

function actionLabel(action: InvestigationAction) {
  if (action.kind === 'move') return directionLabels[action.target ?? ''] ?? '继续前行';
  if (action.kind === 'return') {
    if (action.target === 'LENS_A3_T03_000') return '回望教室';
    if (action.actionId === 'A3_ROUTE_T00_006_003') return '返回山脚';
    return '回到上一处';
  }
  if (action.kind === 'story' && action.actionId.endsWith('_LEAVE_AND_CONTINUE')) return '结束本段调查';
  return action.label;
}

interface FieldTrailProps {
  actions: InvestigationAction[];
  lensId: string;
  notes: ReactNode;
  status: string;
  onOpenMaterial: (id: string) => void;
}

function closePanel(panel: HTMLDetailsElement, focus = false) {
  panel.open = false;
  if (focus) panel.querySelector('summary')?.focus({ preventScroll: true });
}

export function FieldTrail({ actions, lensId, notes, status, onOpenMaterial }: FieldTrailProps) {
  const bar = useRef<HTMLElement>(null);
  const [reasonFor, setReasonFor] = useState<string | null>(null);
  const visible = actions.filter(action => action.state !== 'unavailable');
  const ready = (kind: InvestigationAction['kind']) => visible.find(action => action.kind === kind && action.state === 'ready');
  // Closing a stage as soon as it unlocks would skip the last photographs.
  // The earlier exit stays available in the route panel.
  const forward = ready('move');
  const primary = ready('observe') ?? ready('memory')
    ?? forward ?? ready('story') ?? visible.find(action => action.kind === 'move' || action.kind === 'story' || action.kind === 'memory');
  // At the cave there is also a shortcut all the way back to the foot of the hill.
  const back = visible.find(action => action.actionId === 'A3_ROUTE_T00_006_005' && action.state === 'ready')
    ?? ready('return');
  const others = visible.filter(action => action !== primary && action !== back);

  useLayoutEffect(() => {
    bar.current?.querySelectorAll<HTMLDetailsElement>('details[open]').forEach(panel => closePanel(panel));
    setReasonFor(null);
  }, [lensId]);
  useEffect(() => {
    function dismiss(event: Event) {
      const target = event.target;
      if (!(target instanceof Element) || target.closest('.investigation-detail__backdrop')) return;
      bar.current?.querySelectorAll<HTMLDetailsElement>('details[name="act3-scene-notes"][open]').forEach(panel => {
        if (!panel.contains(target)) closePanel(panel);
      });
      if (!target.closest('.field-action')) setReasonFor(null);
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, []);

  const render = (action: InvestigationAction, slot: 'forward' | 'back' | 'menu') => {
    const blocked = action.state === 'blocked';
    const open = blocked && reasonFor === action.actionId;
    const reasonId = 'reason-' + action.actionId;
    return <div key={slot === 'menu' ? action.actionId : slot} className={`field-action field-action--${slot}`}>
      {/* An observation turns into a different action. Unmount its trigger so
          the dialog restores focus to the clue instead of the next move. */}
      <button key={action.kind === 'observe' ? action.actionId : slot} type="button" data-action-id={action.actionId} data-action-kind={action.kind} data-action-state={action.state}
        disabled={action.state === 'completed'} aria-expanded={blocked ? open : undefined} aria-controls={open ? reasonId : undefined}
        onClick={event => {
          if (blocked) {
            setReasonFor(open ? null : action.actionId);
            return;
          }
          setReasonFor(null);
          const routePanel = event.currentTarget.closest('details');
          if (routePanel) closePanel(routePanel, true);
          action.onActivate?.(event.currentTarget);
        }}>
        {slot === 'back' && <span aria-hidden="true">←</span>}
        {actionLabel(action)}
        {blocked ? <small>查看原因</small> : slot === 'forward' && <span aria-hidden="true">⟶</span>}
      </button>
      {open && <div className="field-reason" id={reasonId} role="note">
        <p>{action.reason || '这项行动目前还不能继续。'}</p>
        {action.relatedMaterials?.map(item => <button key={item.id} type="button"
          onClick={event => {
            const routePanel = event.currentTarget.closest('details');
            if (routePanel) closePanel(routePanel);
            setReasonFor(null);
            onOpenMaterial(item.id);
          }}>
          查看相关材料：{item.label}
        </button>)}
      </div>}
    </div>;
  };
  return <nav ref={bar} className="field-trail" aria-label="现场照片导航与其他行动"
    onKeyDown={event => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const panel = bar.current?.querySelector<HTMLDetailsElement>('details[name="act3-scene-notes"][open]');
      if (reasonFor) {
        bar.current?.querySelector<HTMLButtonElement>('.field-action button[aria-expanded="true"]')?.focus();
        setReasonFor(null);
      } else if (panel) closePanel(panel, true);
      else return;
      event.preventDefault();
      event.stopPropagation();
    }}>
    {notes}
    <span className="sr-only" role="status">{status}</span>
    <div className="field-trail__actions">
      {back && render(back, 'back')}
      {others.length > 0 && <details className="field-routes" name="act3-scene-notes"
        onToggle={event => { if (!event.currentTarget.open) setReasonFor(null); }}>
        <summary>路线</summary>
        <div className="field-routes__panel">
          <p>{status}</p>
          {others.map(action => render(action, 'menu'))}
        </div>
      </details>}
      {primary && render(primary, 'forward')}
    </div>
  </nav>;
}
