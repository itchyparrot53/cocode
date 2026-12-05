import type { Monaco } from "@monaco-editor/react";

export const LIGHT_THEME = "rustpad-light";
export const DARK_THEME = "rustpad-dark";

/** Registers editor themes that match the app's light and dark palettes. */
export function defineThemes(monaco: Monaco) {
  // A restrained syntax palette: keywords stay in the text colour, strings
  // carry the lime accent, and comments recede.
  monaco.editor.defineTheme(LIGHT_THEME, {
    base: "vs",
    inherit: true,
    rules: [
      { token: "", foreground: "17171b" },
      { token: "comment", foreground: "8b8b93", fontStyle: "italic" },
      { token: "keyword", foreground: "17171b", fontStyle: "bold" },
      { token: "string", foreground: "4f7a12" },
      { token: "number", foreground: "a1460f" },
      { token: "type", foreground: "2b5d74" },
      { token: "type.identifier", foreground: "2b5d74" },
      { token: "delimiter", foreground: "6b6b73" },
      { token: "attribute.name", foreground: "2b5d74" },
      { token: "tag", foreground: "2b5d74" },
      { token: "regexp", foreground: "a1460f" },
    ],
    colors: {
      "editor.background": "#fbfbf9",
      "editorGutter.background": "#fbfbf9",
      "editor.lineHighlightBackground": "#f1f1ec",
      "editor.lineHighlightBorder": "#00000000",
      "editorLineNumber.foreground": "#adada6",
      "editorLineNumber.activeForeground": "#17171b",
      "editorCursor.foreground": "#17171b",
      "editor.selectionBackground": "#c6f36b99",
      "editor.inactiveSelectionBackground": "#c6f36b55",
      "editorIndentGuide.background1": "#e9e9e3",
      "editorIndentGuide.activeBackground1": "#cfcfc8",
      "editorWidget.background": "#fefefd",
      "editorWidget.border": "#e1e1db",
      "scrollbarSlider.background": "#17171b1a",
      "scrollbarSlider.hoverBackground": "#17171b2e",
      "editorBracketHighlight.foreground1": "#6b6b73",
      "editorBracketHighlight.foreground2": "#6b6b73",
      "editorBracketHighlight.foreground3": "#6b6b73",
      "editorBracketHighlight.foreground4": "#6b6b73",
      "editorBracketHighlight.foreground5": "#6b6b73",
      "editorBracketHighlight.foreground6": "#6b6b73",
    },
  });
  monaco.editor.defineTheme(DARK_THEME, {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "", foreground: "dcdcd8" },
      { token: "comment", foreground: "6e6e76", fontStyle: "italic" },
      { token: "keyword", foreground: "f2f2ef", fontStyle: "bold" },
      { token: "string", foreground: "bfe873" },
      { token: "number", foreground: "e6a472" },
      { token: "type", foreground: "8ebbd0" },
      { token: "type.identifier", foreground: "8ebbd0" },
      { token: "delimiter", foreground: "8a8a92" },
      { token: "attribute.name", foreground: "8ebbd0" },
      { token: "tag", foreground: "8ebbd0" },
      { token: "regexp", foreground: "e6a472" },
    ],
    colors: {
      "editor.background": "#141417",
      "editorGutter.background": "#141417",
      "editor.lineHighlightBackground": "#1a1a1e",
      "editor.lineHighlightBorder": "#00000000",
      "editorLineNumber.foreground": "#46464e",
      "editorLineNumber.activeForeground": "#ececea",
      "editorCursor.foreground": "#c6f36b",
      "editor.selectionBackground": "#c6f36b40",
      "editor.inactiveSelectionBackground": "#c6f36b22",
      "editorIndentGuide.background1": "#222227",
      "editorIndentGuide.activeBackground1": "#3a3a42",
      "editorWidget.background": "#1b1b1f",
      "editorWidget.border": "#27272c",
      "scrollbarSlider.background": "#ececea14",
      "scrollbarSlider.hoverBackground": "#ececea26",
      "editorBracketHighlight.foreground1": "#8a8a92",
      "editorBracketHighlight.foreground2": "#8a8a92",
      "editorBracketHighlight.foreground3": "#8a8a92",
      "editorBracketHighlight.foreground4": "#8a8a92",
      "editorBracketHighlight.foreground5": "#8a8a92",
      "editorBracketHighlight.foreground6": "#8a8a92",
    },
  });

  // Monaco measures glyphs once; re-measure after the web font loads so the
  // cursor lines up with the text.
  document.fonts?.ready.then(() => monaco.editor.remeasureFonts());
}
