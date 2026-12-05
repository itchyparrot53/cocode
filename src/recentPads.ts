import useLocalStorageState from "use-local-storage-state";

/** A pad this browser has opened. */
export type RecentPad = {
  id: string;
  lastOpened: number;
  language?: string;
  locked?: boolean;
};

const MAX_RECENT = 9;

/** Pads opened in this browser, most recent first. */
export function useRecentPads() {
  const [pads, setPads] = useLocalStorageState<RecentPad[]>("recentPads", {
    defaultValue: [],
  });

  function touch(id: string, language?: string) {
    setPads((current) => {
      const previous = current.find((pad) => pad.id === id);
      const updated: RecentPad = {
        id,
        lastOpened: Date.now(),
        language: language ?? previous?.language,
        locked: previous?.locked,
      };
      return [updated, ...current.filter((pad) => pad.id !== id)].slice(
        0,
        MAX_RECENT,
      );
    });
  }

  function setLocked(id: string, locked: boolean) {
    setPads((current) =>
      current.map((pad) => (pad.id === id ? { ...pad, locked } : pad)),
    );
  }

  function forget(id: string) {
    setPads((current) => current.filter((pad) => pad.id !== id));
  }

  return { pads, touch, setLocked, forget };
}

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

/** Formats a timestamp as "5 minutes ago", "yesterday", etc. */
export function timeAgo(timestamp: number): string {
  const seconds = Math.round((timestamp - Date.now()) / 1000);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31536000],
    ["month", 2592000],
    ["week", 604800],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) {
      return relative.format(Math.round(seconds / size), unit);
    }
  }
  return "just now";
}
