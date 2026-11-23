import './filmSubtitle.css';

export function FilmSubtitle({ text }: { text: string }) {
  return <div className="film-subtitle" aria-label="现场旁白字幕" role="note"><span>{text}</span></div>;
}
