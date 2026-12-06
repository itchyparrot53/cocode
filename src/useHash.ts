import { useEffect, useState } from "react";

/** First word of a pad ID: what kind of thing. */
const modifiers = [
  "async", "atomic", "binary", "boolean", "buffered", "cached", "compiled",
  "concurrent", "decoded", "deployed", "dynamic", "encoded", "encrypted",
  "forked", "global", "hashed", "headless", "hex", "idle", "immutable",
  "indexed", "inline", "lazy", "linked", "local", "merged", "minified",
  "modular", "mutable", "native", "nested", "null", "offline", "parallel",
  "patched", "private", "quantum", "recursive", "remote", "rogue", "root",
  "sandboxed", "serial", "signed", "sorted", "stateless", "static", "sudo",
  "synced", "typed", "unicode", "virtual", "volatile",
]; // prettier-ignore

/** Second word of a pad ID: the thing. */
const things = [
  "array", "bitmap", "branch", "buffer", "byte", "cache", "cipher", "cluster",
  "commit", "compiler", "cookie", "cursor", "daemon", "debugger", "diff",
  "endpoint", "firewall", "function", "gateway", "hash", "heap", "kernel",
  "lambda", "loop", "macro", "matrix", "module", "mutex", "node", "opcode",
  "packet", "parser", "patch", "payload", "pixel", "pointer", "process",
  "protocol", "proxy", "query", "queue", "regex", "router", "runtime",
  "sandbox", "schema", "script", "server", "shell", "socket", "stack",
  "string", "syntax", "terminal", "thread", "token", "tuple", "vector",
]; // prettier-ignore

const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

function pick(items: string[]): string {
  return items[Math.floor(Math.random() * items.length)];
}

/**
 * Generates a pad ID from today's date and two tech terms, like
 * `20261206sun-async-kernel`.
 */
export function generateId(now = new Date()): string {
  const date =
    String(now.getFullYear()) +
    String(now.getMonth() + 1).padStart(2, "0") +
    String(now.getDate()).padStart(2, "0") +
    weekdays[now.getDay()];
  return `${date}-${pick(modifiers)}-${pick(things)}`;
}

/** What's at a pad ID on this server, as far as the welcome page can tell. */
export type PadStatus = "new" | "in-use" | "locked" | "unknown";

/** Asks the server whether a pad exists, without joining it. */
export async function checkPad(id: string): Promise<PadStatus> {
  try {
    const response = await fetch(`/api/text/${encodeURIComponent(id)}`);
    // 401 and 429 mean a locked pad exists; any text means it's in use.
    if (response.status === 401 || response.status === 429) return "locked";
    if (!response.ok) return "unknown";
    return (await response.text()) === "" ? "new" : "in-use";
  } catch {
    return "unknown";
  }
}

/**
 * Generates a pad ID that isn't already in use on this server, so New pad
 * never drops someone into another person's pad. Tries `first` before
 * generating others. Gives up checking after a few tries or if the server
 * can't be asked, and returns the last ID.
 */
export async function generateFreeId(first = generateId()): Promise<string> {
  let id = first;
  for (let attempt = 0; attempt < 5; attempt++) {
    const status = await checkPad(id);
    if (status === "new" || status === "unknown") return id;
    id = generateId();
  }
  return id;
}

/**
 * Extracts a pad ID from user input: a full link, a `#code`, or a bare code.
 * Returns null if the input can't be a pad ID.
 */
export function parsePadInput(input: string): string | null {
  let value = input.trim();
  const hashIndex = value.indexOf("#");
  if (hashIndex !== -1) value = value.slice(hashIndex + 1);
  if (!value || value.length > 256 || /[\s/?#\\]/.test(value)) return null;
  return value;
}

/** Returns the current URL hash without `#`, or "" on the welcome page. */
function useHash() {
  const [hash, setHash] = useState(() => window.location.hash.slice(1));

  useEffect(() => {
    const handler = () => setHash(window.location.hash.slice(1));
    window.addEventListener("hashchange", handler);
    return () => window.removeEventListener("hashchange", handler);
  }, []);

  return hash;
}

export default useHash;
