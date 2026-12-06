import { describe, expect, it } from "vitest";

import { detectLanguage, fileNameFor } from "./languageInfo";
import { RESTING_POSE, cocoText, renderCoco } from "./mascot/coco";
import { generateId, parsePadInput } from "./useHash";

describe("language detection", () => {
  it.each([
    ["rust", "fn main() {\n    let mut v: Vec<i32> = Vec::new();\n}"],
    ["python", "import os\n\ndef run(self):\n    print('hi')\n"],
    ["json", '{\n  "name": "cocode",\n  "version": 1\n}'],
    ["go", "package main\n\nfunc main() {\n  x := 1\n  fmt.Println(x)\n}"],
    ["sql", "SELECT id, name\nFROM users\nWHERE id = 1;"],
  ])("recognises %s", (language, code) => {
    expect(detectLanguage(code)).toBe(language);
  });

  it("leaves prose alone", () => {
    expect(
      detectLanguage("lunch at noon\nthen a walk\nthen coffee"),
    ).toBeNull();
  });

  it("names downloads by language", () => {
    expect(fileNameFor("k3Fp9a", "rust")).toBe("k3Fp9a.rs");
    expect(fileNameFor("k3Fp9a", "unknown")).toBe("k3Fp9a.txt");
  });
});

describe("pad IDs", () => {
  it("start with the date and weekday, then two tech terms", () => {
    const id = generateId(new Date(2026, 11, 6));
    expect(id).toMatch(/^20261206sun-[a-z]+-[a-z]+$/);
  });

  it("pad the month and day", () => {
    expect(generateId(new Date(2027, 0, 5))).toMatch(/^20270105tue-/);
  });

  it("are valid pad codes", () => {
    const id = generateId();
    expect(parsePadInput(id)).toBe(id);
    expect(parsePadInput(`https://cocode.example/#${id}`)).toBe(id);
  });
});

describe("pad links", () => {
  it.each([
    ["https://cocode.example/#k3Fp9a", "k3Fp9a"],
    ["#k3Fp9a", "k3Fp9a"],
    ["  k3Fp9a  ", "k3Fp9a"],
  ])("reads %s", (input, id) => {
    expect(parsePadInput(input)).toBe(id);
  });

  it("rejects things that can't be pad codes", () => {
    expect(parsePadInput("")).toBeNull();
    expect(parsePadInput("two words")).toBeNull();
    expect(parsePadInput("a/b")).toBeNull();
  });
});

describe("Coco", () => {
  it("draws a body, glowing face and live light", () => {
    const cells = renderCoco(48, 24, RESTING_POSE);
    const kinds = new Set(cells.filter(Boolean).map((cell) => cell!.kind));
    expect(kinds).toEqual(new Set(["body", "rim", "face", "accent", "shadow"]));
  });

  it("renders the same pose identically", () => {
    expect(cocoText(40, 20)).toBe(cocoText(40, 20));
  });

  it("changes expression with mood", () => {
    const idle = cocoText(40, 20, RESTING_POSE);
    const happy = cocoText(40, 20, { ...RESTING_POSE, mood: "happy" });
    expect(happy).not.toBe(idle);
  });
});
