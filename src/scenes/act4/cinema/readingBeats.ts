export type BeatLine = { text: string; offset: number };
/** A beat is a display slice of one saved page. Never alter the source characters. */
export function readingBeats(paragraphs: readonly string[]): BeatLine[][] {
  const beats: BeatLine[][] = [];
  let size = 0;
  for (const [offset, paragraph] of paragraphs.entries()) {
    const sentences = paragraph.match(/[^。！？……\n]*[。！？……\n]+[”’」』]*|[^。！？……\n]+$/gu) ?? [paragraph];
    let line = '';
    for (const sentence of sentences) {
      if (line && line.length + sentence.length > 145) {
        beats.push([{ text: line, offset }]);
        line = '';
        size = 0;
      }
      line += sentence;
    }
    if (!size || size + line.length > 150 || (size >= 85 && /^\s*[“「]/u.test(line))) {
      beats.push([{ text: line, offset }]);
      size = line.length;
    } else {
      beats[beats.length - 1].push({ text: line, offset });
      size += line.length;
    }
  }
  return beats;
}
