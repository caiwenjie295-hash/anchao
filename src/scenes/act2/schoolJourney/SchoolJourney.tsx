import { useEffect, useRef } from 'react';
import { assetLoader } from '../../../core/assetLoader';
import type { StateManager } from '../../../core/stateManager';
import { schoolHotspotById } from '../../../data/act2SchoolData';
import { SchoolSymbolComparison } from '../SchoolSymbolComparison';
import { CampusMap } from './CampusMap';
import { CampusPlace } from './CampusPlace';
import { SchoolNotebookMaterial, SchoolResultsMaterial, SchoolTeacherMaterial } from './SchoolMaterials';
import { SchoolFieldNotes, SchoolConversation } from './SchoolFieldNotes';
import { placeName, places, type Place } from './schoolWalk';
import { useSchoolJourneyController } from './useSchoolJourneyController';
import './schoolJourney.css';
import './schoolWalk.css';
import './schoolCinema.css';

export function SchoolJourney({ manager, onReturnToDesktop }: { manager: StateManager; onReturnToDesktop?: () => void }) {
  const c = useSchoolJourneyController(manager, onReturnToDesktop);
  const { view, place, destination } = c.walk;
  const heading = useRef<HTMLHeadingElement>(null);
  const ranks = schoolHotspotById.get('HOTSPOT_A2_T05_RANKS')!.ranks!;
  const ranksRead = c.flags.FLAG_A2_SCORE_CHANGE_KNOWN === true;
  const completed = c.flags.FLAG_A2_SS_MATCH_CONFIRMED === true;
  const journal = () => c.show(completed ? 'complete' : 'judgment');
  const titles = {
    memory: '在校门口', place: placeName(place), map: '往哪里走？', travel: '去' + placeName(destination ?? place),
    teacher: '班主任还记得他', results: '玻璃后面的成绩单', notebook: '王澳的物理笔记',
    compare: '这道笔迹，在哪里见过？', judgment: '王澳是从什么时候变的？', complete: '合上笔记，和小月聊聊',
  };
  useEffect(() => {
    const scene = heading.current?.closest<HTMLElement>('.investigation-shell__scene');
    if (scene) scene.scrollTop = 0;
    heading.current?.focus({ preventScroll: true });
  }, [view, place]);

  const routeButton = (target: Place, label: string) => <button className="walk-primary" data-walk-to={target} onClick={() => c.travel(target)}>{label} →</button>;
  const materialNext = () => {
    if (c.ready) return <button className="walk-primary" data-school-action="journal" onClick={journal}>记下两人查到的事</button>;
    if (view === 'notebook') return <button className="walk-primary" data-school-action="compare" onClick={() => c.show('compare')}>拿出山洞照片，并排看看</button>;
    if (!c.teacherRead) return routeButton('office', '去办公室问问老师');
    if (!c.thanksRead) return view === 'results' ? null : routeButton('honor', '去光荣榜找那张表');
    return routeButton('classroom', '去王澳以前的教室');
  };
  const atPlace = view === 'memory' || view === 'place';
  const onMap = view === 'map' || view === 'travel';
  const material = view === 'teacher' || view === 'results' || view === 'notebook';
  return <section className="school-journey school-walk" data-scene-desk={atPlace ? undefined : ""} data-school-step={view} data-school-place={place} aria-label="高中变化调查">
    {!atPlace && <img className="school-setting" src={assetLoader.get(places[place].imageId)?.src} alt="" />}
    <header className="walk-heading">
      <h2 ref={heading} tabIndex={-1}>{titles[view]}</h2>
      <nav aria-label="校园导航">
        {view === 'map' || material || view === 'judgment' || view === 'complete'
          ? <button onClick={() => c.show('place')}>回到{placeName(place)}</button> : null}
        {!onMap && <button className="walk-map-toggle" data-school-action="map" onClick={() => c.show('map')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15" /></svg> 校园图
        </button>}
      </nav>
    </header>
    {atPlace && <CampusPlace key={place} place={place} intro={view === 'memory'} ranksRead={ranksRead}
      teacherRead={c.teacherRead} thanksRead={c.thanksRead} notebookRead={c.flags.FLAG_A2_SCHOOL_SS_FOUND === true}
      matched={c.school.symbolMatchConfirmed} ready={c.ready || completed} journal={journal} travel={c.travel} read={c.openMaterial} />}
    {onMap && <CampusMap key={view} place={place} destination={destination} travel={c.travel} arrive={c.arrive} />}
    {material && <div className="walk-material">
      {view === 'teacher' && <SchoolTeacherMaterial sawRanks={ranksRead} />}
      {view === 'results' && <SchoolResultsMaterial ranks={ranks} thanksRead={c.thanksRead} readThanks={c.readThanks} />}
      {view === 'notebook' && <SchoolNotebookMaterial />}
      <footer className="walk-next">{materialNext()}</footer>
    </div>}
    {view === 'compare' && <SchoolSymbolComparison manager={manager} onClose={() => c.show('notebook')}
      continueLabel={c.teacherRead && c.thanksRead ? '去整理调查记录' : '收起对照，继续走访'} onConfirm={c.confirmSymbol} onContinueToJudgment={c.afterCompare} />}
    {view === 'judgment' && <SchoolFieldNotes picks={c.picks} choose={c.setPicks} keep={c.confirmTimeline} />}
    {view === 'complete' && <SchoolConversation topic={c.topic} setTopic={c.setTopic}
      search={c.enterQiming} stay={() => c.show('place')} />}
    {c.feedback && <p className="walk-feedback" role="status">{c.feedback}</p>}
  </section>;
}
