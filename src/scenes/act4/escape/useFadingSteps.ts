import { useEffect, useRef } from 'react';
import { backgroundMusicPlayer } from '../../../media/backgroundMusicPlayer';
import left from '../../../assets/audio/site/left.wav?url&no-inline';
import right from '../../../assets/audio/site/right.wav?url&no-inline';

// Only attenuate the individual footsteps, never the saved master volume.
export function useFadingSteps() {
  const clip = useRef<HTMLAudioElement | null>(null);
  const gain = useRef(0);
  useEffect(() => {
    const sync = () => {
      const { enabled, volume } = backgroundMusicPlayer.getSnapshot();
      if (!clip.current) return;
      clip.current.volume = gain.current * volume;
      if (!enabled || document.hidden) clip.current.pause();
    };
    const unsubscribe = backgroundMusicPlayer.subscribe(sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', sync);
      clip.current?.pause();
      clip.current = null;
    };
  }, []);

  return (index: number) => {
    const { enabled, volume } = backgroundMusicPlayer.getSnapshot();
    if (!enabled || !volume || !document.documentElement.clientWidth || document.hidden || typeof HTMLDialogElement === 'undefined'
      || typeof HTMLDialogElement.prototype.showModal !== 'function') return;
    clip.current?.pause();
    const audio = new Audio(index % 4 === 1 ? left : right);
    gain.current = Math.max(.06, .49 - index * .037);
    audio.volume = volume * gain.current;
    audio.playbackRate = Math.max(.72, 1 - index * .024);
    clip.current = audio;
    void audio.play()?.catch(() => { /* Progress is independent of media playback. */ });
  };
}
