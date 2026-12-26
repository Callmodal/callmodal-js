/**
 * The live transcript of a voice conversation. The widget reports it with its `caption` event (specs/22 §4), whose
 * lines `withLine` puts together.
 *
 * FALLBACK, for widget builds older than that event only: such a widget still shows the finished lines of both sides
 * in its panel, an `<ol aria-label="Live captions">` in an open shadow root that keeps the last 20. `watchCaptions`
 * reads that list as it changes. A build without the list simply yields no lines.
 */
import type { TranscriptLine } from "./types.js";

/** `lines` with `line` added, or put in the place of the text it replaces. */
export function withLine(
  lines: readonly TranscriptLine[],
  line: TranscriptLine,
): readonly TranscriptLine[] {
  return lines.some((known) => known.id === line.id)
    ? lines.map((known) => (known.id === line.id ? line : known))
    : [...lines, line];
}

/** Fallback: a line as the panel draws it, without an id. */
export type DrawnLine = Pick<TranscriptLine, "role" | "text">;

export const CAPTIONS_SELECTOR = 'ol[aria-label="Live captions"]';

function readLines(list: Element): DrawnLine[] {
  const lines: DrawnLine[] = [];
  for (const item of list.children) {
    const text = item.querySelector(".caption-text")?.textContent.trim() ?? "";
    if (text !== "") {
      lines.push({ role: item.classList.contains("user") ? "user" : "assistant", text });
    }
  }
  return lines;
}

function sameLine(a: DrawnLine | undefined, b: DrawnLine | undefined): boolean {
  return a?.role === b?.role && a?.text === b?.text;
}

/** Fallback: the lines of `next` that `previous` did not show yet; both are windows sliding over one conversation. */
export function newLines(previous: readonly DrawnLine[], next: readonly DrawnLine[]): DrawnLine[] {
  for (let overlap = Math.min(previous.length, next.length); overlap > 0; overlap -= 1) {
    const tail = previous.slice(previous.length - overlap);
    if (tail.every((line, index) => sameLine(line, next[index]))) {
      return next.slice(overlap);
    }
  }
  return [...next];
}

/** Fallback: calls `onLines` with each new finished line until the returned function is called. */
export function watchCaptions(
  root: ShadowRoot | null,
  onLines: (lines: DrawnLine[]) => void,
): () => void {
  const list = root?.querySelector(CAPTIONS_SELECTOR) ?? null;
  if (list === null) {
    return () => undefined;
  }
  let shown: DrawnLine[] = [];
  const read = (): void => {
    const current = readLines(list);
    const added = newLines(shown, current);
    shown = current;
    if (added.length > 0) {
      onLines(added);
    }
  };
  const observer = new MutationObserver(read);
  observer.observe(list, { childList: true });
  read();
  return () => {
    observer.disconnect();
  };
}
