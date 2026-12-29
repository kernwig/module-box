/**
 * Markdown emphasis within one line: `**bold**`, `*italic*`, `***both***`.
 * Kept free of Obsidian imports so it can be unit-tested with the Node test
 * runner.
 */

export interface Segment {
  text: string;
  bold: boolean;
  italic: boolean;
}

/** A run of consecutive asterisks; `start`..`end` are the ones not yet paired. */
interface Run {
  start: number;
  end: number;
  length: number;
  canOpen: boolean;
  canClose: boolean;
}

const isSpace = (c: string | undefined) => c === undefined || /\s/.test(c);
const isPunct = (c: string | undefined) => c !== undefined && /[\p{P}\p{S}]/u.test(c);

/**
 * Split a line into styled segments, dropping the markers. Pairing follows
 * CommonMark, so asterisks that don't pair up (a footnote such as `1/2 Trade*`,
 * or `2 * 3`) stay as text. `\*` is a literal asterisk.
 */
export function parseEmphasis(line: string): Segment[] {
  const hidden = new Set<number>();
  const bold = new Set<number>();
  const italic = new Set<number>();

  const runs: Run[] = [];
  for (let i = 0; i < line.length; ) {
    if (line[i] === "\\" && (line[i + 1] === "*" || line[i + 1] === "\\")) {
      hidden.add(i);
      i += 2;
      continue;
    }
    if (line[i] !== "*") {
      i++;
      continue;
    }
    const start = i;
    while (line[i] === "*") i++;
    const before = line[start - 1];
    const after = line[i];
    runs.push({
      start,
      end: i,
      length: i - start,
      canOpen: !isSpace(after) && (!isPunct(after) || isSpace(before) || isPunct(before)),
      canClose: !isSpace(before) && (!isPunct(before) || isSpace(after) || isPunct(after)),
    });
  }

  const openers: Run[] = [];
  for (const run of runs) {
    while (run.canClose && run.start < run.end) {
      const at = openers.findLastIndex((o) => canPair(o, run));
      if (at === -1) break;
      const opener = openers[at];
      const size = opener.end - opener.start >= 2 && run.end - run.start >= 2 ? 2 : 1;
      const style = size === 2 ? bold : italic;
      for (let i = opener.end; i < run.start; i++) style.add(i);
      // Pair the innermost asterisks: the opener's last, the closer's first.
      for (let i = 0; i < size; i++) {
        hidden.add(--opener.end);
        hidden.add(run.start++);
      }
      // Anything opened inside the pair can no longer close outside it.
      openers.length = opener.start < opener.end ? at + 1 : at;
    }
    if (run.canOpen && run.start < run.end) openers.push(run);
  }

  const out: Segment[] = [];
  for (let i = 0; i < line.length; i++) {
    if (hidden.has(i)) continue;
    const last = out[out.length - 1];
    if (last && last.bold === bold.has(i) && last.italic === italic.has(i)) {
      last.text += line[i];
    } else {
      out.push({ text: line[i], bold: bold.has(i), italic: italic.has(i) });
    }
  }
  return out;
}

/** CommonMark's "multiple of 3" rule, which keeps `*a**b*` one italic span. */
function canPair(opener: Run, closer: Run): boolean {
  if (!opener.canClose && !closer.canOpen) return true;
  return (
    (opener.length + closer.length) % 3 !== 0 ||
    (opener.length % 3 === 0 && closer.length % 3 === 0)
  );
}
