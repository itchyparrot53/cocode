/** File extensions for downloads, by Monaco language id. */
const EXTENSIONS: Record<string, string> = {
  bat: "bat",
  c: "c",
  clojure: "clj",
  coffeescript: "coffee",
  cpp: "cpp",
  csharp: "cs",
  css: "css",
  dart: "dart",
  dockerfile: "Dockerfile",
  elixir: "ex",
  fsharp: "fs",
  go: "go",
  graphql: "graphql",
  html: "html",
  ini: "ini",
  java: "java",
  javascript: "js",
  json: "json",
  julia: "jl",
  kotlin: "kt",
  less: "less",
  lua: "lua",
  markdown: "md",
  mysql: "sql",
  "objective-c": "m",
  pascal: "pas",
  perl: "pl",
  pgsql: "sql",
  php: "php",
  plaintext: "txt",
  powershell: "ps1",
  proto: "proto",
  python: "py",
  r: "r",
  ruby: "rb",
  rust: "rs",
  scala: "scala",
  scss: "scss",
  shell: "sh",
  sql: "sql",
  swift: "swift",
  typescript: "ts",
  xml: "xml",
  yaml: "yaml",
};

/** A file name for a pad's contents, e.g. `k3Fp9a.rs`. */
export function fileNameFor(id: string, language: string): string {
  const ext = EXTENSIONS[language] ?? "txt";
  return ext === "Dockerfile" ? "Dockerfile" : `${id}.${ext}`;
}

/** Ordered signatures: the first language with enough matches wins. */
const SIGNATURES: [string, RegExp[]][] = [
  ["json", [/^\s*[{[]/, /"[^"]+"\s*:/, /^\s*[}\]]\s*$/m]],
  [
    "html",
    [
      /<!doctype html|<html[\s>]/i,
      /<\/(div|body|head|p|span)>/i,
      /<(div|span|a|p)\s/i,
    ],
  ],
  [
    "rust",
    [
      /\bfn\s+\w+\s*\(/,
      /\blet\s+mut\b/,
      /\bimpl\b|\bpub\s+(fn|struct|enum)\b|::/,
      /->\s*\w+|&self|Vec<|Option</,
    ],
  ],
  ["go", [/^package\s+\w+/m, /\bfunc\s+\w*\s*\(/, /:=/, /\bfmt\.\w+/]],
  [
    "python",
    [
      /^\s*def\s+\w+\(.*\):/m,
      /^\s*(import|from)\s+\w+/m,
      /\bself\b|\belif\b|print\(/,
      /:\s*$/m,
    ],
  ],
  [
    "typescript",
    [
      /\binterface\s+\w+|\btype\s+\w+\s*=/,
      /:\s*(string|number|boolean)\b/,
      /\b(const|let)\s+\w+/,
      /=>/,
    ],
  ],
  [
    "javascript",
    [
      /\b(const|let|var)\s+\w+\s*=/,
      /\bfunction\b|=>/,
      /console\.log|document\.|require\(/,
      /;\s*$/m,
    ],
  ],
  [
    "java",
    [
      /\bpublic\s+(class|static|void)\b/,
      /System\.out\.print/,
      /\bimport\s+java\./,
      /\bprivate\s+\w+\s+\w+;/,
    ],
  ],
  [
    "csharp",
    [
      /\busing\s+System/,
      /\bnamespace\s+\w+/,
      /\bpublic\s+(class|void)\b/,
      /Console\.Write/,
    ],
  ],
  [
    "cpp",
    [/#include\s*<\w+(\.h)?>/, /\bstd::/, /\bint\s+main\s*\(/, /cout\s*<</],
  ],
  [
    "c",
    [/#include\s*<\w+\.h>/, /\bint\s+main\s*\(/, /printf\s*\(/, /\bmalloc\(/],
  ],
  ["php", [/<\?php/, /\$\w+\s*=/, /\becho\b/, /->\w+\(/]],
  [
    "ruby",
    [/^\s*def\s+\w+/m, /^\s*end\s*$/m, /\bputs\b|\brequire\s+'/, /@\w+/],
  ],
  [
    "sql",
    [
      /\bselect\b[\s\S]+\bfrom\b/i,
      /\b(insert\s+into|create\s+table|update\s+\w+\s+set)\b/i,
      /\bwhere\b/i,
    ],
  ],
  [
    "css",
    [/^[.#]?[\w-]+\s*\{/m, /^\s*[\w-]+\s*:\s*[^;]+;\s*$/m, /@media|!important/],
  ],
  ["yaml", [/^\w[\w-]*:\s*$/m, /^\s+-\s+\w+/m, /^\w[\w-]*:\s+\S/m]],
  [
    "shell",
    [/^#!.*\b(ba|z)?sh\b/m, /^\s*(echo|export|cd|sudo)\s/m, /\$\{?\w+\}?/],
  ],
  ["markdown", [/^#{1,6}\s+\w/m, /^\s*[-*]\s+\w/m, /\[[^\]]+\]\([^)]+\)/]],
];

/**
 * Guesses the language of pasted code from a few telltale patterns. Returns
 * null when nothing is convincing.
 */
export function detectLanguage(text: string): string | null {
  const sample = text.slice(0, 20000);
  let best: string | null = null;
  let bestScore = 1;
  for (const [language, patterns] of SIGNATURES) {
    const score = patterns.filter((pattern) => pattern.test(sample)).length;
    if (score > bestScore) {
      best = language;
      bestScore = score;
    }
  }
  return best;
}

/** Display names for the languages detection can return. */
export const LANGUAGE_NAMES: Record<string, string> = {
  json: "JSON",
  html: "HTML",
  rust: "Rust",
  go: "Go",
  python: "Python",
  typescript: "TypeScript",
  javascript: "JavaScript",
  java: "Java",
  csharp: "C#",
  cpp: "C++",
  c: "C",
  php: "PHP",
  ruby: "Ruby",
  sql: "SQL",
  css: "CSS",
  yaml: "YAML",
  shell: "Shell",
  markdown: "Markdown",
};
