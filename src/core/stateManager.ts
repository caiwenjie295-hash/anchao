import { eventBus, type EventBus } from './eventBus';
import type {
  Act2ActiveStage, Act2QimingCaseId, Act2QimingConclusionId, Act2QimingNicknameAssessment,
  Act2SchoolEvidenceId, Act2SchoolInferenceId, Act4Stage, AppId, AppState, Bounds, GamePhase, HeibumuNamePart, WalkRoom,
} from './types';
import type { SaveImportResult, SaveRecoveryWriteOptions } from './saveManager';
import type { SaveStoragePort } from './persistence/browserStorage';
import { rememberChapterEntry } from './persistence/chapterEntries';
import { readChapterHistory, type ChapterHistoryReadResult, type ChapterId } from './persistence/chapterHistory';
import { SaveSession } from './persistence/saveSession';
import type { SaveRecoveryState, SaveRecoveryActionResult, SaveStatus } from './persistence/saveRecoveryState';
import type { DomainTransition } from './domain/transitions';
import type { DomainPlan } from './domain/plans';
import * as desktop from './domain/desktop';
import * as applications from './domain/applications';
import * as act1 from './domain/act1';
import * as act2 from './domain/act2';
import * as act3 from './domain/act3';
import * as act4 from './domain/act4';
import { reconcileAct2BridgeProgress } from './domain/act2Bridge';
import type { Act2QimingCaseReviewResult } from './domain/act2';

export type { Act2QimingCaseReviewResult } from './domain/act2';
export type { SaveRecoveryState, SaveRecoveryActionResult, SaveStatus } from './persistence/saveRecoveryState';

type StateListener = () => void;

const viewportBounds = (): Bounds => ({
  x: 0,
  y: 0,
  width: Math.max(320, typeof window === 'undefined' ? 1366 : window.innerWidth),
  height: Math.max(240, (typeof window === 'undefined' ? 768 : window.innerHeight) - 64),
});

export class StateManager {
  private state: AppState;
  private subscribers = new Set<StateListener>();
  private readonly saves: SaveSession;

  constructor(private readonly bus: EventBus = eventBus, initialState?: AppState, private readonly storage?: SaveStoragePort) {
    this.saves = new SaveSession(bus, storage, this.getState, (next) => this.publish(next));
    this.state = initialState ?? this.saves.load();
  }

  getState = (): AppState => this.state;

  subscribe = (listener: StateListener): (() => void) => {
    this.subscribers.add(listener);
    return () => this.subscribers.delete(listener);
  };

  getSaveStatus = (): SaveStatus => this.saves.getSaveStatus();
  subscribeSaveStatus = (listener: StateListener): (() => void) => this.saves.subscribeSaveStatus(listener);
  getRecoveryState = (): SaveRecoveryState => this.saves.getRecoveryState();
  subscribeRecoveryState = (listener: StateListener): (() => void) => this.saves.subscribeRecoveryState(listener);

  /** 订阅 flag:changed 事件，返回取消订阅函数。 */
  subscribeFlagChanged = (handler: (payload: { flagId: string; value: boolean | string | number }) => void): (() => void) => {
    return this.bus.on('flag:changed', handler);
  };

  private publish(next: AppState): void {
    this.state = next;
    this.subscribers.forEach((listener) => listener());
  }

  private apply<Result>(action: DomainTransition<Result> | DomainPlan<Result>): Result {
    if ('steps' in action) {
      // Listeners can dispatch actions synchronously. Never cache state across steps.
      for (const step of action.steps) this.apply(step(this.state));
    } else {
      if (action.commit) {
        this.publish(action.state);
        this.saves.save(action.savePolicy);
      }
      for (const event of action.events) this.bus.emit(event.type, event.payload);
    }
    return action.result;
  }

  resetProgress(): boolean { return this.saves.resetProgress(); }
  getChapterHistory(): ChapterHistoryReadResult { return readChapterHistory(this.storage); }
  replayChapter(chapter: ChapterId): { ok: true } | { ok: false; reason: string } {
    return this.saves.replayChapter(chapter);
  }

  exportSave(): string { return JSON.stringify(this.state, null, 2); }
  exportOriginalSave(): string | null { return this.saves.exportOriginalSave(); }
  exportProtectedOriginalSave(): string | null { return this.saves.exportProtectedOriginalSave(); }

  importSave(serialized: string, options: SaveRecoveryWriteOptions = {}): SaveImportResult {
    return this.saves.importProgress(serialized, options, 'import');
  }

  refreshSaveRecovery(options: SaveRecoveryWriteOptions = {}): SaveRecoveryActionResult {
    return this.saves.refreshSaveRecovery(options);
  }

  adoptAvailableSave(options: SaveRecoveryWriteOptions = {}): SaveRecoveryActionResult {
    return this.saves.adoptAvailableSave(options);
  }

  restoreSaveBackup(options: SaveRecoveryWriteOptions = {}): SaveRecoveryActionResult {
    return this.saves.restoreSaveBackup(options);
  }

  restartFromRecovery(options: SaveRecoveryWriteOptions = {}): SaveRecoveryActionResult {
    return this.saves.restartFromRecovery(options);
  }

  openApp(appId: AppId): void { this.apply(desktop.openApp(this.state, appId)); }
  focusWindow(appId: AppId): void { this.apply(desktop.focusWindow(this.state, appId)); }
  closeWindow(appId: AppId): void { this.apply(desktop.closeWindow(this.state, appId)); }
  minimizeWindow(appId: AppId): void { this.apply(desktop.minimizeWindow(this.state, appId)); }
  toggleTaskbarApp(appId: AppId): void { this.apply(desktop.toggleTaskbarApp(this.state, appId)); }
  toggleMaximize(appId: AppId): void { this.apply(desktop.toggleMaximize(this.state, appId, viewportBounds())); }
  setBounds(appId: AppId, bounds: Bounds): void { this.apply(desktop.setBounds(this.state, appId, bounds)); }

  setFlag(flagId: string, value: boolean | string | number): void {
    this.apply(applications.setFlag(this.state, flagId, value));
  }

  setPhase(phase: GamePhase): void { this.apply(applications.setPhase(this.state, phase)); }

  acknowledgeStoryTransition(id: string): void {
    this.apply(applications.acknowledgeStoryTransition(this.state, id));
  }

  markMailRead(mailId: string): void { this.apply(applications.markMailRead(this.state, mailId)); }
  toggleMailStarred(mailId: string): void { this.apply(applications.toggleMailStarred(this.state, mailId)); }
  recordBrowserSearch(query: string): void { this.apply(applications.recordBrowserSearch(this.state, query)); }

  recordBrowserPageVisit(pageId: string): void {
    this.apply(applications.recordBrowserPageVisit(this.state, pageId));
  }

  setNotepadUserText(userText: string): void { this.apply(applications.setNotepadUserText(this.state, userText)); }
  addNotepadAutoEntry(entryId: string): void { this.apply(applications.addNotepadAutoEntry(this.state, entryId)); }

  // 第一幕
  startJourney(sceneId: string): void { this.apply(act1.startJourney(this.state, sceneId)); }
  enterScene(sceneId: string): void { this.apply(act1.enterScene(this.state, sceneId)); }
  inspectSceneHotspot(hotspotId: string): void { this.apply(act1.inspectSceneHotspot(this.state, hotspotId)); }

  captureScenePhoto(sceneId: string, photoId: string): void {
    this.apply(act1.captureScenePhoto(this.state, sceneId, photoId));
  }

  finishJourney(lastSceneId: string): void { this.apply(act1.finishJourney(this.state, lastSceneId)); }
  openPhotoEditor(photoId: string): void { this.apply(act1.openPhotoEditor(this.state, photoId)); }

  setPhotoAdjustment(photoId: string, adjustment: 'exposure' | 'shadows' | 'contrast', value: number): void {
    this.apply(act1.setPhotoAdjustment(this.state, photoId, adjustment, value));
  }

  inspectPhotoSymbol(photoId: string): void { this.apply(act1.inspectPhotoSymbol(this.state, photoId)); }
  setPhotoZoom(photoId: string, zoom: number): void { this.apply(act1.setPhotoZoom(this.state, photoId, zoom)); }
  finishFirstAct(): void { this.apply(act1.finishFirstAct(this.state)); }

  // 第二幕
  /** Repairs only the derived bridge Flag/note facts from a valid legacy save. */
  reconcileAct2BridgeProgress(): void { this.apply(reconcileAct2BridgeProgress(this.state)); }

  /** 只有第一幕完成且第二幕尚未启动时生效；保留全部第一幕状态。 */
  startSecondAct(): void {
    this.apply(act2.startSecondAct(this.state));
    if (this.state.modules.act2Research.stage === 'search') rememberChapterEntry(2, this.state, this.storage);
  }

  /** 阶段只允许沿主线前进；桥头调查需要至少做过一次相关的 T01 搜索。 */
  setAct2Stage(stage: Act2ActiveStage): void { this.apply(act2.setStage(this.state, stage)); }
  talkToAct2Elder(elderId: string): void { this.apply(act2.talkToElder(this.state, elderId)); }

  /** 只接受契约冻结的三张第一幕证据图；出示证据后线索老人会说出“黑捕木”。 */
  showAct2Evidence(assetId: string): void { this.apply(act2.showEvidence(this.state, assetId)); }

  setHeibumuNameChoice(part: HeibumuNamePart, value: string): void {
    this.apply(act2.setNameChoice(this.state, part, value));
  }

  confirmHeibumuName(): void { this.apply(act2.confirmName(this.state)); }
  visitGazetteSection(sectionId: string): void { this.apply(act2.visitGazetteSection(this.state, sectionId)); }

  /** 契约要求先收窄目录再打开卷册。 */
  openGazetteVolume(volumeId: string): void { this.apply(act2.openGazetteVolume(this.state, volumeId)); }
  openGazettePage(pageId: string): void { this.apply(act2.openGazettePage(this.state, pageId)); }

  /** 读到目标页即记录来源和表层记载；关键词标注仍是可选回看工具。 */
  readAct2GazetteTargetPage(): void { this.apply(act2.readGazetteTargetPage(this.state)); }

  /** 只能给正在阅读的页面加书签或取消书签。 */
  toggleGazetteBookmark(pageId: string): void { this.apply(act2.toggleGazetteBookmark(this.state, pageId)); }
  markGazetteKeyword(keywordId: string): void { this.apply(act2.markGazetteKeyword(this.state, keywordId)); }
  excerptGazetteEntry(entryId: string): void { this.apply(act2.excerptGazetteEntry(this.state, entryId)); }
  readAct2Tale(taleId: string): void { this.apply(act2.readTale(this.state, taleId)); }
  collectAct2Tale(taleId: string): void { this.apply(act2.collectTale(this.state, taleId)); }

  /** 阅读志异后主动摘取一条证据；来源笔记随首次摘录自动登记。 */
  toggleAct2TaleEvidence(evidenceId: string): void { this.apply(act2.toggleTaleEvidence(this.state, evidenceId)); }

  selectAct2TaleInference(inferenceId: 'accompanied-change' | 'recovery-or-imitation' | 'complete-transfer'): void {
    this.apply(act2.selectTaleInference(this.state, inferenceId));
  }

  /** 读完三篇后才可作出暂定判断，保留证据不足和过度推断的反馈。 */
  inferAct2TransferPattern(inferenceId: 'accompanied-change' | 'recovery-or-imitation' | 'complete-transfer'): 'blocked' | 'insufficient' | 'overclaim' | 'accepted' {
    return this.apply(act2.inferTransferPattern(this.state, inferenceId));
  }

  placeAct2TaleCard(cardId: string): void { this.apply(act2.placeTaleCard(this.state, cardId)); }
  finishAct2TaleSorting(): void { this.apply(act2.finishTaleSorting(this.state)); }
  acknowledgeAct2TransferInference(): void { this.apply(act2.acknowledgeTransferInference(this.state)); }

  /** 只能由小月的新微信内容主动触发；重载不会越级进入。 */
  enterAct2School(): void { this.apply(act2.enterSchool(this.state)); }

  /** 只有 T05 双 S 已确认且玩家进行了有效启明搜索时才能进入 T06。 */
  enterAct2QimingResearch(): void { this.apply(act2.enterQimingResearch(this.state)); }

  inferAct2QimingNameMatch(person: 'huang' | 'zhong'): void {
    this.apply(act2.inferQimingNameMatch(this.state, person));
  }

  /** Optional nickname reading. It records uncertainty only and never gates the main route. */
  recordAct2QimingNicknameAssessment(assessment: Act2QimingNicknameAssessment): boolean {
    return this.apply(act2.recordQimingNicknameAssessment(this.state, assessment));
  }

  /** Records one实名个案 in a single persistent action after both cited pages were opened. */
  reviewAct2QimingCase(caseId: Act2QimingCaseId, sourcePageIds: string[], conclusionId: Act2QimingConclusionId): Act2QimingCaseReviewResult {
    return this.apply(act2.reviewQimingCase(this.state, caseId, sourcePageIds, conclusionId));
  }

  /** Legacy callers cannot bypass the two required case reviews. */
  confirmAct2OtherCasesAbnormal(): void {}

  visitAct2SchoolArea(areaId: string): void { this.apply(act2.visitSchoolArea(this.state, areaId)); }
  inspectAct2SchoolHotspot(hotspotId: string): void { this.apply(act2.inspectSchoolHotspot(this.state, hotspotId)); }
  acknowledgeAct2TeacherAccount(): void { this.apply(act2.acknowledgeTeacherAccount(this.state)); }
  readAct2SchoolRanks(): void { this.apply(act2.readSchoolRanks(this.state)); }
  readAct2QimingTestimonial(): void { this.apply(act2.readQimingTestimonial(this.state)); }
  inspectAct2SchoolNotebook(): void { this.apply(act2.inspectSchoolNotebook(this.state)); }
  confirmAct2SchoolSymbolMatch(): void { this.apply(act2.confirmSchoolSymbolMatch(this.state)); }

  toggleAct2SchoolEvidence(evidenceId: Act2SchoolEvidenceId): void {
    this.apply(act2.toggleSchoolEvidence(this.state, evidenceId));
  }

  selectAct2SchoolInference(inferenceId: Act2SchoolInferenceId): void {
    this.apply(act2.selectSchoolInference(this.state, inferenceId));
  }

  confirmAct2SchoolTimeline(): void { this.apply(act2.confirmSchoolTimeline(this.state)); }

  /** 只有 T06 收束且玩家主动点击入口才进入 T07；重复点击无副作用。 */
  enterAct2FinaleInvestigation(): void { this.apply(act2.enterFinaleInvestigation(this.state)); }

  /** 只接受冻结的资料 ID；打开受访视频后写入 FOUND。 */
  viewAct2T07Material(materialId: string): void { this.apply(act2.viewT07Material(this.state, materialId)); }

  /** 只在真实播放推进时调用；拖动进度条不算覆盖。 */
  markAct2T07SegmentPlayed(segmentId: string): void { this.apply(act2.markT07SegmentPlayed(this.state, segmentId)); }

  /** 截图必须落在登记的关键帧窗口内；不接受伪造帧 ID 或窗口外的时间。 */
  captureAct2T07Frame(frameId: string, timeMs: number): void {
    this.apply(act2.captureT07Frame(this.state, frameId, timeMs));
  }

  /** 只能核对已经截到的帧；比对结果持久化，缩放与开合只是瞬时状态。 */
  compareAct2T07TempleFrame(frameId: string, featureId: string): boolean {
    return this.apply(act2.compareT07TempleFrame(this.state, frameId, featureId));
  }

  /** Compare and record the matching exterior evidence atomically. */
  submitAct2T07Comparison(frameId: string, featureId: string): 'recorded' | 'already-recorded' | 'invalid-frame' | 'invalid-feature' | 'insufficient-evidence' | 'wrong-stage' {
    return this.apply(act2.submitT07Comparison(this.state, frameId, featureId));
  }

  confirmAct2T07TempleFrame(): void { this.apply(act2.confirmT07TempleFrame(this.state)); }

  /** 双 S 只来自合影右下角的主动检查与确认。 */
  confirmAct2T07PhotoSymbol(): void { this.apply(act2.confirmT07PhotoSymbol(this.state)); }

  /** 地点判断需要主动核对合影双 S 与视频截图中的石质轮廓；完整播放保留为可选行为。 */
  inferAct2T07Location(): void { this.apply(act2.inferT07Location(this.state)); }
  planAct2T07SecondTrip(): void { this.apply(act2.planT07SecondTrip(this.state)); }

  /** 幕末收束只在行程确认后写入一次；之后可回看资料但不自动进入第三幕。 */
  completeAct2T07Finale(): void { this.apply(act2.completeT07Finale(this.state)); }

  // 第三幕
  /** 第三幕在第二幕 T07 完整收束后，由玩家主动进入。 */
  static readonly ACT3_ENTRY_FLAG = act3.ACT3_ENTRY_FLAG;
  static readonly ACT3_GATE_FLAG_T00 = 'FLAG_A3_GATE_REACHED';
  static readonly ACT3_GATE_FLAG_T01 = 'FLAG_A3_INNER_FENCE_PASSED';
  static readonly ACT3_GATE_FLAG_T02 = 'FLAG_A3_CLASSROOM_TURNED';
  static readonly ACT3_COMPLETE_FLAG_T00 = 'FLAG_A3_OLD_ROAD_FOUND';
  static readonly ACT3_COMPLETE_FLAG_T01 = 'FLAG_A3_QIMING_SITE_CONFIRMED';
  static readonly ACT3_COMPLETE_FLAG_T02 = 'FLAG_A3_CLASSROOM_CONTRADICTION_NOTED';
  static readonly ACT3_COMPLETE_FLAG_T03 = 'FLAG_A3_CONFINEMENT_SITE_CONFIRMED';
  static readonly ACT3_COMPLETE_FLAG_T04 = 'FLAG_A3_VVAKE_PAPER_FOUND';
  static readonly ACT3_COMPLETE_FLAG_T05 = 'FLAG_A3_13ACK_PAPER_FOUND';
  static readonly ACT3_COMPLETE_FLAG_T06 = 'FLAG_A3_HEIBUMU_QIMING_LINK_CONFIRMED';
  static readonly ACT3_COMPLETE_FLAG_T07 = 'FLAG_A3_COMPLETE';

  /** 启动第三幕；只在第二幕 T07 完成、第三幕尚未启动时生效。 */
  startAct3(): void {
    this.apply(act3.startAct3(this.state));
    if (this.state.modules.act3.stage === 'T00') rememberChapterEntry(3, this.state, this.storage);
  }

  /** 在一层相邻的可行走空间间移动。 */
  travelAct3(room: WalkRoom): boolean { return this.apply(act3.travelAct3(this.state, room)); }

  focusWalkLens(id: string): boolean { return this.apply(act3.focusWalkLens(this.state, id)); }

  enterAct3Lens(lensId: string): boolean { return this.apply(act3.enterAct3Lens(this.state, lensId)); }

  /** 检视线索；镜头与线索必须属于当前 T。 */
  inspectAct3Clue(clueId: string): void { this.apply(act3.inspectAct3Clue(this.state, clueId)); }

  /** 玩家确认当前阶段结论；只记录判断，不切换地点或阶段。 */
  confirmAct3Stage(): void { this.apply(act3.confirmAct3Stage(this.state)); }

  /** 新阶段上线后，已确认上一阶段的旧存档仍可由玩家主动继续。 */
  advanceAct3Stage(): void { this.apply(act3.advanceAct3Stage(this.state)); }

  /** T07 取出并确认笔记后，玩家主动离开遗址；离开事实只在此时记录。 */
  leaveAct3Stage(): void { this.apply(act3.leaveAct3Stage(this.state)); }

  // 第四幕
  /** 第三幕终点只是入口；玩家在回看笔记时主动开始第四幕。 */
  startAct4(): void {
    this.apply(act3.startAct4(this.state));
    if (this.state.modules.act4.stage === 'T01') rememberChapterEntry(4, this.state, this.storage);
  }

  readAct4NotebookPage(page: number): void { this.apply(act4.readNotebookPage(this.state, page)); }

  checkAct4OldMail(recipient: 'protagonist' | 'xiaoyue'): void {
    this.apply(act4.checkOldMail(this.state, recipient));
  }

  viewAct4WakeMail(): void { this.apply(act4.completeNarrativeAction(this.state, "A4_T04_WAKE_MAIL_OPENED")); }

  /** 答案在控制器中检查；这里只接受语义题目与当前阶段前置。 */
  solveAct4Puzzle(puzzleId: string, selections: string[]): boolean {
    return this.apply(act4.solvePuzzle(this.state, puzzleId, selections));
  }

  loginAct4Accounts(password: string): boolean { return this.apply(act4.loginAccounts(this.state, password)); }
  readAct4Timeline(date: string): void { this.apply(act4.readTimeline(this.state, date)); }

  confirmAct4BroadcastPeriod(period: 'morning' | 'night', groupId: string): boolean {
    return this.apply(act4.confirmBroadcastPeriod(this.state, period, groupId));
  }

  visitAct4BirthdayNode(nodeId: string): void { this.apply(act4.visitBirthdayNode(this.state, nodeId)); }

  advanceAct4Stage(expectedStage: Exclude<Act4Stage, 'inactive'>): void {
    this.apply(act4.advanceNarrativeSection(this.state, expectedStage));
  }

  /** T05 停在家门；玩家再次主动选择才进入机构回忆。 */
  startAct4T06(): void { this.apply(act4.advanceNarrativeSection(this.state, "T05")); }
  visitAct4LaterNode(id: string): void { this.apply(act4.visitLaterNode(this.state, id)); }
  advanceAct4Package(action: 'bag' | 'tape' | 'hide'): void { this.apply(act4.advancePackage(this.state, action)); }
  advanceAct4Broadcast(): void { this.apply(act4.advanceBroadcast(this.state)); }
  openAct4FinalMail(): void { this.apply(act4.completeNarrativeAction(this.state, "A4_T10_FINAL_MAIL_OPENED")); }

  openAct4Archive(): boolean {
    return this.apply(act4.completeNarrativeAction(this.state, "A4_T08_ARCHIVE_OPENED"));
  }

  hideAct4NarrativeNote(): boolean {
    return this.apply(act4.completeNarrativeAction(this.state, "A4_T09_NOTE_HIDDEN"));
  }

  exitAct4NarrativeDoor(): boolean {
    return this.apply(act4.completeNarrativeAction(this.state, "A4_T09_DOOR_EXITED"));
  }

  advanceAct4NarrativeSection(expectedStage: Exclude<Act4Stage, 'inactive'>): void {
    this.apply(act4.advanceNarrativeSection(this.state, expectedStage));
  }

  advanceAct4LaterStage(expectedStage: Exclude<Act4Stage, 'inactive'>): void {
    this.apply(act4.advanceNarrativeSection(this.state, expectedStage));
  }
}

export const stateManager = new StateManager();
