import { InvestigationShell } from '../../components/investigation/InvestigationShell';
import { StateManager, stateManager as defaultManager } from '../../core/stateManager';
import { SchoolJourney } from './schoolJourney/SchoolJourney';

export interface SchoolInvestigationProps { manager?: StateManager; onReturnToDesktop?: () => void }

export function SchoolInvestigation({ manager = defaultManager, onReturnToDesktop }: SchoolInvestigationProps) {
  return <InvestigationShell
    ariaLabel="高中调查"
    className="scene-chrome school-cinema investigation-shell--memory investigation-shell--act2-field-notes investigation-shell--act2-spacious investigation-shell--school-journey"
    actLabel="第二幕 · 小 A 的变化"
    locationLabel="回到母校"
    contextLabel="和小月一起"
    objective="王澳从什么时候开始变了？回学校找找还记得他的人和东西。"
    helpText="点照片里的地点或物件可以走近看。校园图可以选路，一时没头绪时可以问问小月。"
    onExit={onReturnToDesktop ?? (() => {})}
  >
    <SchoolJourney manager={manager} onReturnToDesktop={onReturnToDesktop} />
  </InvestigationShell>;
}
