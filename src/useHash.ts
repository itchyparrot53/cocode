import { useEffect, useState } from "react";

const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const idLen = 6;

/** Generates a random pad ID. */
export function generateId(): string {
  let id = "";
  for (let i = 0; i < idLen; i++) {
    id += chars[Math.floor(Math.random() * chars.length)];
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
