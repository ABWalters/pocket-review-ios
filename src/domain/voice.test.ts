import { describe, expect, it } from "vitest";
import {
  clockText,
  fromVoiceLabel,
  insertAtCursor,
  levelFrom,
  pickMimeType,
  pushLevel,
  reachedLimit,
} from "./voice.ts";

describe("pickMimeType", () => {
  it("prefers audio/mp4, which iOS Safari records", () => {
    expect(pickMimeType(() => true)).toBe("audio/mp4");
  });

  it("falls back to the first type the browser supports", () => {
    expect(pickMimeType((mime) => mime === "audio/webm;codecs=opus")).toBe(
      "audio/webm;codecs=opus",
    );
  });

  it("returns undefined when nothing is supported, so the browser chooses", () => {
    expect(pickMimeType(() => false)).toBeUndefined();
  });
});

describe("clock text", () => {
  it("reads minutes and two-digit seconds", () => {
    expect(clockText(7)).toBe("0:07");
    expect(clockText(14.9)).toBe("0:14");
    expect(clockText(120)).toBe("2:00");
    expect(fromVoiceLabel(14)).toBe("From voice, 0:14");
  });

  it("stops at the two-minute cap", () => {
    expect(reachedLimit(119.9)).toBe(false);
    expect(reachedLimit(120)).toBe(true);
  });
});

describe("insertAtCursor", () => {
  it("inserts at the caret and marks the new range", () => {
    const result = insertAtCursor("Keep this. ", 11, 11, "Cap the jitter.");
    expect(result.value).toBe("Keep this. Cap the jitter.");
    expect(result.from).toBe(11);
    expect(result.to).toBe(26);
  });

  it("replaces a selection", () => {
    const result = insertAtCursor("one two three", 4, 7, "2");
    expect(result.value).toBe("one 2 three");
  });

  it("adds a space when the caret follows a word", () => {
    const result = insertAtCursor("note", 4, 4, "more");
    expect(result.value).toBe("note more");
    expect(result.from).toBe(5);
  });

  it("does not add a space at the start or after a space", () => {
    expect(insertAtCursor("", 0, 0, "hi").value).toBe("hi");
    expect(insertAtCursor("a ", 2, 2, "hi").value).toBe("a hi");
  });

  it("separates the dictated text from a word that follows the caret", () => {
    const result = insertAtCursor("existing note", 0, 0, "New sentence.");
    expect(result.value).toBe("New sentence. existing note");
    expect(result.from).toBe(0);
    expect(result.to).toBe(13);
  });

  it("adds no space when the caret already has a space on each side", () => {
    expect(insertAtCursor("see  more", 4, 4, "the file").value).toBe("see the file more");
  });
});

describe("levelFrom", () => {
  it("is zero for silence and rises with loud samples", () => {
    expect(levelFrom(new Uint8Array(64).fill(128))).toBe(0);
    expect(levelFrom(new Uint8Array(64).fill(255))).toBe(1);
    expect(levelFrom(new Uint8Array(0))).toBe(0);
  });
});

describe("pushLevel", () => {
  it("keeps the newest levels, oldest first", () => {
    expect(pushLevel([0.1, 0.2], 0.3, 2)).toEqual([0.2, 0.3]);
  });
});
