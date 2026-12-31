import { eventBus, type EventBus } from '../core/eventBus';
import { stateManager, type StateManager } from '../core/stateManager';
import {
  MOM_CONTACT_ID, conversationTurns, motherTurn,
  MOM_READ_FLAG,
  MOM_TRIGGERED_FLAG,
  XIAOA_MISSING_KNOWN_FLAG,
  momMessageEvent,
} from '../data/wechatData';

export class Act1PhaseBController {
  private triggerTimer: ReturnType<typeof setTimeout> | null = null;
  private explorationTimer: ReturnType<typeof setTimeout> | null = null;
  private unsubscribe: (() => void)[] = [];

  constructor(
    private readonly manager: StateManager = stateManager,
    private readonly bus: EventBus = eventBus,
  ) {}

  start(): void {
    this.unsubscribe.push(
      this.bus.on('app:opened', ({ appId }) => {
        if (appId === 'wechat') this.scheduleMotherMessage();
      }),
      this.bus.on('chat:opened', ({ contactId }) => {
        if (contactId === MOM_CONTACT_ID) this.markMotherMessageRead();
      }),
      this.bus.on('progress:reset', () => this.clearTimers()),
      this.bus.on('save:imported', () => {
        this.clearTimers();
        const status = this.manager.getState().desktop.windows.wechat.status;
        if (status === 'normal' || status === 'maximized') this.scheduleMotherMessage();
      }),
    );
    const state = this.manager.getState();
    if (state.desktop.windows.wechat.status !== 'closed' && state.desktop.windows.wechat.status !== 'minimized') this.scheduleMotherMessage();
    if (state.game.flags[MOM_TRIGGERED_FLAG] === true && state.game.phase === 'A') this.manager.setPhase('B');
  }

  setExploring(active: boolean): void {
    if (this.explorationTimer !== null) clearTimeout(this.explorationTimer);
    this.explorationTimer = active && this.pending() ? setTimeout(() => this.deliver(), 35_000) : null;
  }

  private clearTimers(): void {
    this.setExploring(false);
    if (this.triggerTimer !== null) clearTimeout(this.triggerTimer);
    this.triggerTimer = null;
  }

  dispose(): void {
    this.clearTimers();
    this.unsubscribe.splice(0).forEach((unsubscribe) => unsubscribe());
  }

  private pending(): boolean {
    const { game } = this.manager.getState();
    return game.act === 1 && !game.flags[MOM_TRIGGERED_FLAG];
  }

  private deliver(): void {
    this.clearTimers();
    if (!this.pending()) return;
    this.manager.setFlag(MOM_TRIGGERED_FLAG, true);
    if (this.manager.getState().game.phase === 'A') this.manager.setPhase('B');
  }

  private scheduleMotherMessage(): void {
    if (this.triggerTimer === null && this.pending()) {
      this.triggerTimer = setTimeout(() => this.deliver(), momMessageEvent.delayMs);
    }
  }

  private markMotherMessageRead(): void {
    const { game } = this.manager.getState();
    if (game.act !== 1 || !game.flags[MOM_TRIGGERED_FLAG]) return;
    if (!game.flags[MOM_READ_FLAG]) this.manager.setFlag(MOM_READ_FLAG, true);
    else if (!game.flags[XIAOA_MISSING_KNOWN_FLAG] && motherTurn(game) === conversationTurns.length) {
      this.manager.setFlag(XIAOA_MISSING_KNOWN_FLAG, true);
    }
  }
}
