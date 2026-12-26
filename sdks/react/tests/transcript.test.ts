import { describe, expect, it } from "vitest";

import { newLines, withLine, type DrawnLine } from "../src/transcript.js";
import type { TranscriptLine } from "../src/index.js";

function lines(...texts: string[]): DrawnLine[] {
  return texts.map((text) => ({ role: "user", text }));
}

describe("newLines", () => {
  it.each([
    ["the first lines", [], ["a", "b"], ["a", "b"]],
    ["an unchanged list", ["a", "b"], ["a", "b"], []],
    ["an appended line", ["a"], ["a", "b"], ["b"]],
    ["a repeated line", ["a", "yes"], ["a", "yes", "yes"], ["yes"]],
    ["a full window that slid", ["a", "b", "c"], ["b", "c", "d"], ["d"]],
    ["a list without overlap", ["a"], ["x", "y"], ["x", "y"]],
    ["a cleared list", ["a"], [], []],
  ])("finds the lines added to %s", (_name, previous, next, added) => {
    expect(newLines(lines(...previous), lines(...next))).toEqual(lines(...added));
  });

  it("tells the speakers apart", () => {
    const previous: DrawnLine[] = [{ role: "user", text: "Hi" }];
    const next: DrawnLine[] = [{ role: "assistant", text: "Hi" }];
    expect(newLines(previous, next)).toEqual(next);
  });
});

describe("withLine", () => {
  const interim: TranscriptLine = { id: "c:1", role: "user", text: "What", final: false };
  const reply: TranscriptLine = { id: "c:2", role: "assistant", text: "Yes?", final: true };

  it("adds a new line at the end", () => {
    expect(withLine([interim], reply)).toEqual([interim, reply]);
  });

  it("replaces a line where it stands", () => {
    const final = { ...interim, text: "What time?", final: true };
    expect(withLine([interim, reply], final)).toEqual([final, reply]);
  });
});
