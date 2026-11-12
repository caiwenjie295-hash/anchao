import { InvestigationShell } from '../../components/investigation/InvestigationShell';
import { StateManager, stateManager as defaultManager } from '../../core/stateManager';
import { SchoolJourney } from './schoolJourney/SchoolJourney';

export interface SchoolInvestigationProps { manager?: StateManager; onReturnToDesktop?: () => void }

export function SchoolInvestigation({ manager = defaultManager, onReturnToDesktop }: SchoolInvestigationProps) {
  return <InvestigationShell
    ariaLabel="高中调查"
    className="investigation-shell--memory investigation-shell--act2-field-notes investigation-shell--act2-spacious investigation-shell--school-journey"
    actLabel="第二幕 · 小 A 的变化"
    locationLabel="高中旧档案"
    contextLabel="按已读材料整理记忆"
    objective="沿着小 A 变化前的旧照片、老师回忆、成绩记录与笔记，整理一条有证据边界的时间线。"
    helpText="进入材料时会登记为已读来源；暂定判断由你选择。"
    onExit={onReturnToDesktop ?? (() => {})}
  >
    <SchoolJourney manager={manager} onReturnToDesktop={onReturnToDesktop} />
  </InvestigationShell>;
}
