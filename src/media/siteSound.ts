import { backgroundMusicPlayer as player } from './backgroundMusicPlayer';
import corridor from '../assets/audio/site/corridor.wav?url&no-inline';
import left from '../assets/audio/site/left.wav?url&no-inline';
import right from '../assets/audio/site/right.wav?url&no-inline';
import paper from '../assets/audio/site/paper.wav?url&no-inline';
import door from '../assets/audio/site/door.wav?url&no-inline';
import clue from '../assets/audio/site/clue.wav?url&no-inline';

const clips = { left, right, paper, door, clue };
type Cue = keyof typeof clips;
const pool = new Map<Cue, HTMLAudioElement>();
const levels = { left: .48, right: .48, paper: .42, clue: .32, door: .9 };

function sync() {
  const { enabled, volume } = player.getSnapshot();
  for (const [cue, audio] of pool) {
    audio.volume = enabled ? volume * levels[cue] : 0;
    if ((!enabled || document.hidden) && !audio.paused) audio.pause();
  }
}

export function mountSiteSound() {
  player.setSceneTrack(corridor);
  const unsubscribe = player.subscribe(sync);
  document.addEventListener('visibilitychange', sync);
  return () => {
    unsubscribe();
    document.removeEventListener('visibilitychange', sync);
    for (const audio of pool.values()) audio.pause();
    pool.clear();
    player.setSceneTrack();
  };
}

export function playSiteCue(cue: Cue) {
  const { volume, enabled } = player.getSnapshot();
  if (!enabled || !volume || document.hidden) return;
  const audio = pool.get(cue) ?? new Audio(clips[cue]);
  pool.set(cue, audio);
  audio.volume = volume * levels[cue];
  audio.currentTime = 0;
  void audio.play()?.catch(() => { /* A blocked cue must never interrupt investigation. */ });
}
