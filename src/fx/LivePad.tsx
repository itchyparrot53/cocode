import { Box, Flex, Text, useColorModeValue } from "@chakra-ui/react";
import { useEffect, useRef } from "react";

import BrandMark from "./BrandMark";

/**
 * A8: a live, fake pad for the welcome page, in place of a screenshot.
 * Phantom Packet selects a comment and rewrites it while Rogue Daemon adds
 * lines below; a line added above someone's cursor moves it down, as in
 * CoCode. Drawn at 1200×750 and scaled to fit. One still frame for people who
 * prefer reduced motion; pauses offscreen.
 */

const DOC = [
  "use std::{sync::Arc, time::Duration};",
  "use tokio::sync::{broadcast, Notify};",
  "use tokio::time::{self, Instant, MissedTickBehavior};",
  "use warp::ws::{Message, WebSocket};",
  "",
  "use crate::{auth::AttemptLimiter, ot::transform_index};",
  "",
  "/// How often the server pings each client to keep proxies and load balancers",
  "/// from closing idle connections.",
  "const PING_INTERVAL: Duration = Duration::from_secs(25);",
  "",
  "/// Connections that answer none of this many pings are closed.",
  "const MAX_UNANSWERED_PINGS: u32 = 3;",
  "",
  "/// A pad that several people are editing at once.",
  "pub struct Pad {",
  "    text: String,",
  "    revision: usize,",
  "    notify: Arc<Notify>,",
  "    update: broadcast::Sender<ServerMsg>,",
  "}",
  "",
  "impl Pad {",
  "    pub async fn on_connection(&self, socket: WebSocket) {",
  "        let id = self.next_id();",
  "        let mut ticker = time::interval(PING_INTERVAL);",
  "        ",
  "        loop {",
  "            ticker.tick().await;",
  "        }",
  "    }",
  "}",
];
const COMMENT = 7;
const YOURS = 26;
const TICK = 28;
const W = 1200;
const H = 750;

const KEYWORDS =
  /^(use|const|pub|struct|impl|fn|let|mut|async|await|self|crate|for|in|if|match|return|Self|loop|while)\b/;

type Cursor = {
  name: string;
  hue: number;
  line: number;
  col: number;
  sel: [number, number] | null;
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function classes(line: string): string[] {
  const out = new Array<string>(line.length).fill("");
  if (/^\s*\/\//.test(line)) return out.fill("t-c");
  let i = 0;
  const mark = (n: number, cls: string) => {
    for (let k = i; k < i + n; k++) out[k] = cls;
    i += n;
  };
  while (i < line.length) {
    const rest = line.slice(i);
    let m: RegExpMatchArray | null;
    if ((m = rest.match(/^"[^"]*"?/))) mark(m[0].length, "t-s");
    else if ((m = rest.match(KEYWORDS))) mark(m[0].length, "t-k");
    else if ((m = rest.match(/^[A-Z][A-Za-z0-9_]*/))) mark(m[0].length, "t-t");
    else if ((m = rest.match(/^[a-z_][A-Za-z0-9_]*!/)))
      mark(m[0].length, "t-t");
    else if ((m = rest.match(/^\d+/))) mark(m[0].length, "t-n");
    else if ((m = rest.match(/^[{}()[\];:,.<>=&!|?]+/)))
      mark(m[0].length, "t-p");
    else if ((m = rest.match(/^[A-Za-z_][A-Za-z0-9_]*/))) mark(m[0].length, "");
    else mark(1, "");
  }
  return out;
}

function LivePad() {
  const frameRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const codeRef = useRef<HTMLDivElement>(null);
  const followRef = useRef<HTMLSpanElement>(null);

  const colors = useColorModeValue(
    {
      bg: "#fbfbf9",
      text: "#17171b",
      k: "#17171b",
      t: "#2b5d74",
      s: "#4f7a12",
      n: "#a1460f",
      p: "#6b6b73",
      c: "#8b8b93",
      gutter: "#adada6",
      active: "#f1f1ec",
      tagL: "42%",
      ink: "#ffffff",
    },
    {
      bg: "#141417",
      text: "#dcdcd8",
      k: "#f2f2ef",
      t: "#8ebbd0",
      s: "#bfe873",
      n: "#e6a472",
      p: "#8a8a92",
      c: "#6e6e76",
      gutter: "#46464e",
      active: "#1a1a1e",
      tagL: "62%",
      ink: "#17171b",
    },
  );

  useEffect(() => {
    const frame = frameRef.current;
    const stage = stageRef.current;
    const code = codeRef.current;
    if (!frame || !stage || !code) return;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let lines = [...DOC];
    let cursors: Cursor[] = [];
    const pp = () => cursors[0];
    const rd = () => cursors[1];
    const setFollow = (on: boolean) => {
      if (!followRef.current) return;
      followRef.current.textContent = on ? "Following" : "Follow";
      followRef.current.dataset.on = on ? "1" : "";
    };
    const reset = () => {
      lines = [...DOC];
      cursors = [
        { name: "Phantom Packet", hue: 24, line: COMMENT, col: 4, sel: null },
        { name: "Rogue Daemon", hue: 140, line: YOURS, col: 8, sel: null },
      ];
      setFollow(false);
    };

    const render = () => {
      let html = "";
      lines.forEach((line, n) => {
        const cls = classes(line);
        const here = cursors.filter((c) => c.line === n);
        let row = "";
        let open = "";
        const close = () => {
          if (open) row += "</span>";
          open = "";
        };
        for (let i = 0; i <= line.length; i++) {
          for (const c of here) {
            if (c.col !== i) continue;
            close();
            row += `<span class="caret" style="--hue:${c.hue}"><span class="caret-tag">${c.name}</span></span>`;
          }
          if (i === line.length) break;
          const sel = here.find((c) => c.sel && i >= c.sel[0] && i < c.sel[1]);
          const key = `${cls[i]}|${sel ? sel.hue : ""}`;
          if (key !== open) {
            close();
            const style = sel ? ` style="--hue:${sel.hue}"` : "";
            row += `<span class="${cls[i]}${sel ? " sel" : ""}"${style}>`;
            open = key;
          }
          row += esc(line[i]);
        }
        close();
        html += `<span class="ln${here.length ? " on" : ""}"><i>${n + 1}</i>${row}</span>`;
      });
      code.innerHTML = html;
    };

    const insert = (c: Cursor, text: string) => {
      const line = lines[c.line];
      lines[c.line] = line.slice(0, c.col) + text + line.slice(c.col);
      for (const o of cursors) {
        if (o !== c && o.line === c.line && o.col >= c.col)
          o.col += text.length;
      }
      c.col += text.length;
    };
    const newline = (c: Cursor, indent: string) => {
      const line = lines[c.line];
      lines.splice(c.line, 1, line.slice(0, c.col), indent + line.slice(c.col));
      for (const o of cursors) if (o !== c && o.line > c.line) o.line++;
      c.line++;
      c.col = indent.length;
    };

    const fit = () =>
      stage.style.setProperty("--scale", String(frame.clientWidth / W));
    const resize = new ResizeObserver(fit);
    resize.observe(frame);
    fit();
    reset();
    render();

    if (reduceMotion) {
      pp().sel = [lines[COMMENT].indexOf("pings"), lines[COMMENT].length];
      pp().col = lines[COMMENT].length;
      insert(rd(), 'info!("client {id} joined");');
      render();
      return () => resize.disconnect();
    }

    let cancelled = false;
    let visible = false;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    observer.observe(frame);
    const sleep = async (ms: number) => {
      await new Promise((r) => setTimeout(r, ms));
      while (!cancelled && (!visible || document.hidden))
        await new Promise((r) => setTimeout(r, 250));
      if (cancelled) throw new Error("stopped");
    };
    const type = async (c: Cursor, text: string, pace = 70) => {
      for (const ch of text) {
        insert(c, ch);
        render();
        await sleep(
          Math.random() < 0.08 ? pace * 5 : pace * (0.6 + Math.random() * 0.8),
        );
      }
    };

    const script = async () => {
      for (;;) {
        reset();
        render();
        await sleep(1200);
        const select = (async () => {
          const c = pp();
          const line = lines[c.line];
          const from = line.indexOf("pings");
          c.col = from;
          render();
          await sleep(500);
          for (let i = from; i <= line.length; i += 2) {
            c.sel = [from, Math.min(i, line.length)];
            c.col = Math.min(i, line.length);
            render();
            await sleep(28);
          }
          await sleep(700);
          const [a, b] = c.sel!;
          lines[c.line] = line.slice(0, a) + line.slice(b);
          c.col = a;
          c.sel = null;
          render();
          await sleep(300);
          await type(c, "checks in on each client, to stop proxies", 60);
        })();
        const you = (async () => {
          await sleep(900);
          await type(rd(), 'info!("client {id} joined");', 75);
        })();
        await Promise.all([select, you]);
        await sleep(700);
        const c = pp();
        c.line = TICK;
        c.col = lines[TICK].length;
        render();
        await sleep(700);
        rd().col = lines[rd().line].length;
        newline(rd(), "        ");
        render();
        await sleep(400);
        await Promise.all([
          type(rd(), "self.notify.notify_waiters();", 75),
          (async () => {
            await sleep(600);
            newline(c, "            ");
            render();
            await sleep(300);
            await type(c, "self.ping(id).await?;", 85);
          })(),
        ]);
        setFollow(true);
        await sleep(3600);
      }
    };
    script().catch(() => {});

    return () => {
      cancelled = true;
      observer.disconnect();
      resize.disconnect();
    };
  }, []);

  const tag = (hue: number) => `hsl(${hue}, 70%, ${colors.tagL})`;

  return (
    <Box
      ref={frameRef}
      position="relative"
      w="full"
      aspectRatio={W / H}
      overflow="hidden"
      bg={colors.bg}
      role="img"
      aria-label="A CoCode pad with two people editing Rust: one selects a comment and rewrites it while the other types a new line."
    >
      <Flex
        ref={stageRef}
        direction="column"
        position="absolute"
        left={0}
        top={0}
        w={`${W}px`}
        h={`${H}px`}
        transform="scale(var(--scale, 1))"
        transformOrigin="0 0"
        aria-hidden
        sx={{
          ".ln": {
            display: "block",
            height: "21px",
            whiteSpace: "pre",
            paddingRight: "20px",
          },
          ".ln.on": { background: colors.active },
          ".ln i": {
            display: "inline-block",
            width: "56px",
            paddingRight: "22px",
            textAlign: "right",
            fontStyle: "normal",
            color: colors.gutter,
          },
          ".ln.on i": { color: colors.text },
          ".t-k": { color: colors.k, fontWeight: 600 },
          ".t-t": { color: colors.t },
          ".t-s": { color: colors.s },
          ".t-n": { color: colors.n },
          ".t-p": { color: colors.p },
          ".t-c": { color: colors.c, fontStyle: "italic" },
          ".sel": {
            background: `hsla(var(--hue), 70%, 60%, 0.28)`,
          },
          ".caret": {
            position: "relative",
            display: "inline-block",
            width: 0,
            height: "1.3em",
            verticalAlign: "-0.25em",
            borderLeft: `2px solid hsl(var(--hue), 70%, ${colors.tagL})`,
            marginRight: "-2px",
          },
          ".caret-tag": {
            position: "absolute",
            left: "-2px",
            top: "-15px",
            padding: "1px 5px",
            borderRadius: "4px 4px 4px 0",
            background: `hsl(var(--hue), 70%, ${colors.tagL})`,
            color: colors.ink,
            font: `600 10px/1.4 "Geist Variable", sans-serif`,
            whiteSpace: "nowrap",
          },
        }}
      >
        <Flex
          h="54px"
          align="center"
          gap={2.5}
          px={4}
          borderBottom="1px solid"
          borderColor="line"
          fontSize="14px"
          flexShrink={0}
        >
          <BrandMark size={20} />
          <Text fontWeight={600} letterSpacing="-0.03em">
            CoCode
          </Text>
          <Text color="faint">/</Text>
          <Text fontFamily="mono" fontSize="13px" color="muted">
            20261206sun-async-kernel
          </Text>
          <Flex ml="auto" align="center" gap={2.5}>
            <Flex align="center" gap={1.5} fontSize="12.5px" color="muted">
              <Box w="7px" h="7px" rounded="full" bg="lime.500" />
              Live
            </Flex>
            <Box w="22px" h="22px" rounded="full" bg={tag(24)} />
            <Box
              px={3}
              h="28px"
              display="flex"
              alignItems="center"
              rounded="full"
              border="1px solid"
              borderColor="line"
              fontSize="12.5px"
              color="muted"
            >
              Lock
            </Box>
            <Box
              px={3}
              h="28px"
              display="flex"
              alignItems="center"
              rounded="full"
              bg="primary"
              color="onPrimary"
              fontSize="12.5px"
              fontWeight={500}
            >
              Share
            </Box>
          </Flex>
        </Flex>
        <Flex flex={1} minH={0}>
          <Flex
            direction="column"
            gap={2}
            w="232px"
            p={4}
            borderRight="1px solid"
            borderColor="line"
            fontSize="13px"
            flexShrink={0}
          >
            <Text fontSize="11.5px" color="faint" fontFamily="mono">
              language
            </Text>
            <Box
              h="32px"
              px={3}
              display="flex"
              alignItems="center"
              border="1px solid"
              borderColor="line"
              rounded="full"
              fontFamily="mono"
              fontSize="12.5px"
            >
              rust
            </Box>
            <Text fontSize="11.5px" color="faint" fontFamily="mono" mt={3}>
              2 people here
            </Text>
            {[
              { name: "Rogue Daemon", hue: 140, note: "you" },
              { name: "Phantom Packet", hue: 24, note: "Follow" },
            ].map((p) => (
              <Flex key={p.name} align="center" gap={2} py={1}>
                <Box w="18px" h="18px" rounded="full" bg={tag(p.hue)} />
                <Text flex={1}>{p.name}</Text>
                <Text
                  as="span"
                  ref={p.note === "Follow" ? followRef : undefined}
                  fontSize="11.5px"
                  color="faint"
                  sx={{ "&[data-on='1']": { color: "lime.500" } }}
                >
                  {p.note}
                </Text>
              </Flex>
            ))}
          </Flex>
          <Box
            ref={codeRef}
            flex={1}
            py={3.5}
            overflow="hidden"
            fontFamily="mono"
            fontSize="13px"
            lineHeight="21px"
            color={colors.text}
          />
        </Flex>
      </Flex>
    </Box>
  );
}

export default LivePad;
