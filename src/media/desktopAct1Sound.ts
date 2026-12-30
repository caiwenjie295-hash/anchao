import { useEffect } from 'react';
import { backgroundMusicPlayer } from './backgroundMusicPlayer';
import music from '../assets/audio/desktopAct1/music.mp3?url&no-inline';
import open from '../assets/audio/desktopAct1/open.wav?url&no-inline';
import close from '../assets/audio/desktopAct1/close.wav?url&no-inline';
import message from '../assets/audio/desktopAct1/message.wav?url&no-inline';
import tick from '../assets/audio/desktopAct1/tick.wav?url&no-inline';

const sounds = { open, close, message, tick };
let playing: HTMLAudioElement | undefined;
let source: keyof typeof sounds | undefined;

function syncVolume() {
  if (!playing) return;
  const { enabled, volume } = backgroundMusicPlayer.getSnapshot();
  if (!enabled || !volume || document.hidden) playing.pause();
  playing.volume = volume;
}

export function feedback(sound: keyof typeof sounds) {
  const { enabled, volume } = backgroundMusicPlayer.getSnapshot();
  if (!enabled || !volume || document.hidden || !playing) return;
  if (source !== sound) {
    playing.src = sounds[sound];
    source = sound;
  } else playing.currentTime = 0;
  void playing.play()?.catch(() => {});
}

export function useDesktopSound(active: boolean) {
  useEffect(() => {
    if (!active) return;
    backgroundMusicPlayer.setSceneTrack(music);
    playing = document.createElement('audio');
    syncVolume();
    const unsubscribe = backgroundMusicPlayer.subscribe(syncVolume);
    document.addEventListener('visibilitychange', syncVolume);
    const click = (event: MouseEvent) => {
      const button = event.target instanceof Element && event.target.closest('.desktop--a1 button');
      if (!button || button.matches('.desktop-icon, .taskbar__app, [data-open-app]')) return;
      feedback(button.matches('.window-controls button:first-child, .window-controls__close') ? 'close' : 'tick');
    };
    document.addEventListener('click', click, true);
    return () => {
      unsubscribe();
      document.removeEventListener('click', click, true);
      document.removeEventListener('visibilitychange', syncVolume);
      playing?.pause();
      playing = undefined;
      source = undefined;
      backgroundMusicPlayer.setSceneTrack();
    };
  }, [active]);
}
