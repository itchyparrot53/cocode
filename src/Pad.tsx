import {
  Box,
  Button,
  Flex,
  HStack,
  Icon,
  IconButton,
  Link,
  Text,
  Tooltip,
  useColorMode,
  useColorModeValue,
  useToast,
} from "@chakra-ui/react";
import Editor from "@monaco-editor/react";
import { editor } from "monaco-editor/esm/vs/editor/editor.api";
import { useEffect, useMemo, useRef, useState } from "react";
import { PiLinkBold, PiMoonBold, PiSunBold } from "react-icons/pi";
import useLocalStorageState from "use-local-storage-state";

import exampleCode from "../cocode-server/src/pad.rs?raw";
import CommandPalette, {
  Command,
  PaletteButton,
  usePaletteShortcut,
} from "./CommandPalette";
import ConnectionStatus, { Connection } from "./ConnectionStatus";
import LockScreen from "./LockScreen";
import PadOverlay from "./PadOverlay";
import PasswordMenu from "./PasswordMenu";
import ReadCodeConfirm from "./ReadCodeConfirm";
import Sidebar, { MobileMenu, SidebarProps } from "./Sidebar";
import { Avatar } from "./User";
import CoCode, { AuthError, LockState, Notice, UserInfo } from "./cocode";
import BrandMark from "./fx/BrandMark";
import { burstFrom } from "./fx/burst";
import { LANGUAGE_NAMES, detectLanguage, fileNameFor } from "./languageInfo";
import languages from "./languages.json";
import type { Mood } from "./mascot/coco";
import "./monacoSetup";
import { DARK_THEME, LIGHT_THEME, defineThemes } from "./monacoThemes";
import { generateName, isLegacyName } from "./names";
import { timeAgo, useRecentPads } from "./recentPads";
import { generateFreeId } from "./useHash";

function getWsUri(id: string) {
  const url = new URL(`api/socket/${id}`, window.location.href);
  url.protocol = url.protocol == "https:" ? "wss:" : "ws:";
  return url.href;
}

function generateHue() {
  return Math.floor(Math.random() * 360);
}

/** Link back to the welcome page. */
export function homeHref() {
  return window.location.pathname;
}

type PadProps = { id: string };

/** The collaborative editor for one pad. */
function Pad({ id }: PadProps) {
  const toast = useToast();
  const { colorMode, toggleColorMode } = useColorMode();
  const [language, setLanguage] = useState("plaintext");
  const [connection, setConnection] = useState<Connection>("disconnected");
  const [users, setUsers] = useState<Record<number, UserInfo>>({});
  const [name, setName] = useLocalStorageState("name", {
    defaultValue: generateName,
  });
  const [hue, setHue] = useLocalStorageState("hue", {
    defaultValue: generateHue,
  });
  const [editor, setEditor] = useState<editor.IStandaloneCodeEditor>();
  const client = useRef<CoCode>();
  const { pads, touch, setLocked } = useRecentPads();
  const [lock, setLock] = useState<LockState>({
    locked: false,
    available: false,
  });
  const [auth, setAuth] = useState<{
    error: AuthError | null;
    responseId: number;
  } | null>(null);
  const previousLocked = useRef<boolean | null>(null);
  const [ready, setReady] = useState(false);
  const [empty, setEmpty] = useState(true);
  const [readCodeConfirmOpen, setReadCodeConfirmOpen] = useState(false);
  const [following, setFollowing] = useState<number | null>(null);
  const [storageNote, setStorageNote] = useState("Changes sync live.");
  const languageRef = useRef(language);
  languageRef.current = language;
  const [paletteOpen, setPaletteOpen] = useState(false);
  const shareRef = useRef<HTMLButtonElement>(null);
  const burstColor = useColorModeValue("#86b32e", "#c6f36b");
  // B5: Coco's moment-to-moment news (someone joined, link copied) and hops.
  const [news, setNews] = useState<string | null>(null);
  const [hopKey, setHopKey] = useState(0);
  const newsTimer = useRef(0);
  const announce = (text: string) => {
    setNews(text);
    setHopKey((k) => k + 1);
    window.clearTimeout(newsTimer.current);
    newsTimer.current = window.setTimeout(() => setNews(null), 4000);
  };
  const knownUsers = useRef<Record<number, UserInfo> | null>(null);

  usePaletteShortcut(() => setPaletteOpen((open) => !open));

  const documentUrl = `${window.location.origin}${window.location.pathname}#${id}`;

  // Replace automatic names from the old "Anonymous Animal" scheme.
  useEffect(() => {
    if (isLegacyName(name)) setName(generateName());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    document.title = `${id} | CoCode`;
    touch(id);
    return () => {
      document.title = "CoCode";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (editor?.getModel()) {
      const model = editor.getModel()!;
      model.setValue("");
      model.setEOL(0); // LF
      client.current = new CoCode({
        uri: getWsUri(id),
        editor,
        onConnected: () => setConnection("connected"),
        onDisconnected: () => setConnection("disconnected"),
        onNotice: (notice) => showNotice(toast, notice),
        onChangeLanguage: (language) => {
          if (languages.includes(language)) {
            setLanguage(language);
          }
        },
        onChangeUsers: setUsers,
        passwordKey: id,
        onAuthRequired: (error) =>
          setAuth((current) => ({
            error,
            responseId: (current?.responseId ?? 0) + 1,
          })),
        onAuthenticated: () => setAuth(null),
        onLockChange: setLock,
        onReady: () => setReady(true),
        onFollowStop: () => setFollowing(null),
        onServerInfo: ({ persistent, keepDays }) =>
          setStorageNote(storageNoteFor(persistent, keepDays)),
      });
      const contentListener = editor.onDidChangeModelContent(() =>
        setEmpty(model.getValueLength() === 0),
      );
      return () => {
        contentListener.dispose();
        client.current?.dispose();
        client.current = undefined;
      };
    }
  }, [id, editor, toast, setUsers]);

  // Announce lock changes made while the pad is open, and remember them for
  // the recent pads list.
  useEffect(() => {
    if (
      previousLocked.current !== null &&
      previousLocked.current !== lock.locked
    ) {
      toast({
        title: lock.locked ? "Pad locked" : "Password removed",
        description: lock.locked
          ? "Anyone opening this pad now needs the password."
          : "Anyone with the link can open this pad again.",
        status: "info",
        duration: 3000,
        isClosable: true,
      });
    }
    previousLocked.current = lock.locked;
    setLocked(id, lock.locked);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lock.locked]);

  useEffect(() => {
    if (connection === "connected") {
      client.current?.setInfo({ name, hue });
    }
  }, [connection, name, hue]);

  // B5: tell Coco when people come and go (not for the people already here
  // when you arrive).
  useEffect(() => {
    const before = knownUsers.current;
    knownUsers.current = users;
    if (!before) return;
    const joined = Object.keys(users).filter((id) => !(id in before));
    const left = Object.keys(before).filter((id) => !(id in users));
    if (joined.length) announce(`${users[Number(joined[0])].name} joined`);
    else if (left.length) announce(`${before[Number(left[0])].name} left`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users]);
  useEffect(() => {
    if (connection !== "connected") knownUsers.current = null;
    else if (!knownUsers.current) knownUsers.current = users;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connection]);
  useEffect(() => () => window.clearTimeout(newsTimer.current), []);

  function handleLanguageChange(language: string) {
    setLanguage(language);
    touch(id, language);
    if (client.current?.setLanguage(language)) {
      toast({
        title: "Language updated",
        description: (
          <>
            Everyone is now editing in{" "}
            <Text as="span" fontWeight="semibold">
              {language}
            </Text>
            .
          </>
        ),
        status: "info",
        duration: 2000,
        isClosable: true,
      });
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(documentUrl);
    } catch {
      // Some browsers refuse the clipboard; show the link to copy by hand.
      toast({
        title: "Couldn't copy the link",
        description: documentUrl,
        status: "warning",
        duration: 8000,
        isClosable: true,
      });
      return;
    }
    // B3: a burst of glyphs from Share, and Coco hops.
    burstFrom(shareRef.current, burstColor);
    announce("Link copied. Send it over.");
    toast({
      title: "Link copied",
      description: "Anyone with this link can edit the pad.",
      status: "success",
      duration: 2500,
      isClosable: true,
    });
  }

  function handleFollow(userId: number | null) {
    setFollowing(userId);
    client.current?.follow(userId);
  }

  function handleDownload() {
    const text = editor?.getModel()?.getValue() ?? "";
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = fileNameFor(id, language);
    link.click();
    URL.revokeObjectURL(url);
  }

  function showAutosaved() {
    toast({
      id: "autosaved",
      title: "CoCode saves automatically",
      description:
        "Every change is synced as you type. Use Download to keep a copy.",
      status: "info",
      duration: 3000,
      isClosable: true,
    });
  }

  // Cmd/Ctrl+S outside the editor: explain autosave instead of the browser's
  // save dialog.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        showAutosaved();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Sets the language when someone pastes recognisable code into plain text. */
  function detectOnPaste(text: string) {
    if (languageRef.current !== "plaintext" || text.split("\n").length < 3) {
      return;
    }
    const detected = detectLanguage(text);
    if (!detected || !languages.includes(detected)) return;
    setLanguage(detected);
    touch(id, detected);
    client.current?.setLanguage(detected);
    toast({
      title: `Looks like ${LANGUAGE_NAMES[detected] ?? detected}`,
      description:
        "Syntax highlighting switched for everyone. Change it any time in the language menu.",
      status: "info",
      duration: 4000,
      isClosable: true,
    });
  }

  function handleLoadSample(confirmed: boolean) {
    if (editor?.getModel()) {
      const model = editor.getModel()!;
      const range = model.getFullModelRange();

      // If there are at least 10 lines of code, ask for confirmation.
      if (range.endLineNumber >= 10 && !confirmed) {
        setReadCodeConfirmOpen(true);
        return;
      }

      model.pushEditOperations(
        editor.getSelections(),
        [{ range, text: exampleCode }],
        () => null,
      );
      editor.setPosition({ column: 0, lineNumber: 0 });
      if (language !== "rust") {
        handleLanguageChange("rust");
      }
    }
  }

  const others = Object.entries(users);
  const sidebarProps: SidebarProps = {
    language,
    currentUser: { name, hue },
    users,
    following,
    storageNote,
    onLanguageChange: handleLanguageChange,
    onLoadSample: () => handleLoadSample(false),
    onDownload: handleDownload,
    onFollow: handleFollow,
    onChangeName: (name) => {
      if (name.length > 0) setName(name);
    },
    onChangeColor: () => setHue(generateHue()),
    coco: cocoStatus(),
  };

  /** B5: Coco's mood and line in the sidebar, from the pad's state. */
  function cocoStatus(): { mood: Mood; text: string; hopKey: number } {
    const followed = following !== null ? users[following]?.name : null;
    if (connection !== "connected")
      return { mood: "sleepy", text: "Reconnecting to the server…", hopKey };
    if (news) return { mood: "idle", text: news, hopKey };
    if (followed)
      return { mood: "idle", text: `Following ${followed}.`, hopKey };
    if (lock.locked)
      return { mood: "guard", text: "Locked with a password.", hopKey };
    return {
      mood: "idle",
      text: others.length
        ? "All changes synced."
        : "Share the link to code together.",
      hopKey,
    };
  }

  // B2: the pad's command palette.
  const commands = useMemo<Command[]>(
    () => [
      { label: "Copy the link", hint: "share", run: handleCopy },
      {
        label: "Download",
        hint: fileNameFor(id, language),
        run: handleDownload,
      },
      {
        label: "Load the example code",
        hint: "rust",
        run: () => handleLoadSample(false),
      },
      ...others.map(([userId, info]) =>
        following === Number(userId)
          ? {
              label: `Stop following ${info.name}`,
              hint: "follow",
              run: () => handleFollow(null),
            }
          : {
              label: `Follow ${info.name}`,
              hint: "follow",
              run: () => handleFollow(Number(userId)),
            },
      ),
      {
        label: "Pick a new colour",
        hint: "you",
        run: () => setHue(generateHue()),
      },
      {
        label:
          colorMode === "dark" ? "Switch to light mode" : "Switch to dark mode",
        hint: "theme",
        run: toggleColorMode,
      },
      {
        label: "New pad",
        hint: "fresh link",
        run: async () => {
          window.location.hash = await generateFreeId();
        },
      },
      {
        label: "Back to home",
        hint: "/",
        run: () => {
          window.location.href = homeHref();
        },
      },
      ...languages.map((lang) => ({
        label: `Language: ${lang}`,
        hint: lang === language ? "current" : "language",
        keywords: "language syntax highlight",
        searchOnly: true,
        run: () => handleLanguageChange(lang),
      })),
      ...pads
        .filter((pad) => pad.id !== id)
        .map((pad) => ({
          label: `Open ${pad.id}`,
          hint: `recent · ${timeAgo(pad.lastOpened)}`,
          keywords: "recent pad",
          searchOnly: true,
          run: () => {
            window.location.hash = pad.id;
          },
        })),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, language, users, following, colorMode, pads],
  );

  return (
    <Flex direction="column" h="100dvh" overflow="hidden" bg="canvas">
      <Flex
        as="header"
        h="56px"
        flexShrink={0}
        align="center"
        justify="space-between"
        px={{ base: 3, md: 5 }}
        gap={4}
      >
        <HStack spacing={2.5} minW={0}>
          {/* B1 */}
          <Link
            href={homeHref()}
            aria-label="CoCode home"
            display="flex"
            alignItems="center"
            gap={2}
            fontWeight={600}
            letterSpacing="-0.03em"
            fontSize="17px"
            _hover={{ textDecoration: "none", opacity: 0.7 }}
          >
            <BrandMark size={22} />
            {/* On phones the mark alone links home, leaving room for the ID. */}
            <Text as="span" display={{ base: "none", sm: "inline" }}>
              CoCode
            </Text>
          </Link>
          <Text color="faint" aria-hidden>
            /
          </Text>
          <Text fontFamily="mono" fontSize="sm" color="muted" noOfLines={1}>
            {id}
          </Text>
        </HStack>

        <HStack spacing={{ base: 2, md: 3 }}>
          <ConnectionStatus connection={connection} />
          {others.length > 0 && (
            <HStack spacing={-1.5} display={{ base: "none", sm: "flex" }}>
              {others.slice(0, 4).map(([userId, info]) => (
                <Tooltip key={userId} label={info.name}>
                  <Box>
                    <Avatar info={info} ring />
                  </Box>
                </Tooltip>
              ))}
              {others.length > 4 && (
                <Text fontSize="xs" color="muted" pl={2.5}>
                  +{others.length - 4}
                </Text>
              )}
            </HStack>
          )}
          <PasswordMenu
            lock={lock}
            onSetPassword={(password) => client.current?.setPassword(password)}
          />
          <Button
            ref={shareRef}
            size="sm"
            variant="primary"
            leftIcon={<Icon as={PiLinkBold} />}
            onClick={handleCopy}
          >
            Share
          </Button>
          <PaletteButton onClick={() => setPaletteOpen(true)} />
          <MobileMenu {...sidebarProps} />
          <IconButton
            size="sm"
            variant="ghost"
            rounded="full"
            aria-label={
              colorMode === "dark"
                ? "Switch to light mode"
                : "Switch to dark mode"
            }
            icon={<Icon as={colorMode === "dark" ? PiSunBold : PiMoonBold} />}
            onClick={toggleColorMode}
          />
        </HStack>
      </Flex>

      <Flex flex="1 0" minH={0} px={{ base: 0, md: 3 }} pb={{ base: 0, md: 3 }}>
        <Sidebar {...sidebarProps} />
        <ReadCodeConfirm
          isOpen={readCodeConfirmOpen}
          onClose={() => setReadCodeConfirmOpen(false)}
          onConfirm={() => {
            handleLoadSample(true);
            setReadCodeConfirmOpen(false);
          }}
        />

        <Box
          flex={1}
          minW={0}
          h="100%"
          bg="surface"
          borderStyle="solid"
          borderColor="line"
          borderWidth={{ base: "1px 0 0", md: "1px" }}
          rounded={{ base: "none", md: "container" }}
          overflow="hidden"
          position="relative"
        >
          {!ready && !auth && (
            <PadOverlay
              opaque
              mood="sleepy"
              title="Connecting to the pad"
              hint="Coco is waking up the server."
            />
          )}
          {ready && empty && !auth && (
            <PadOverlay
              mood="idle"
              title="This pad is empty"
              hint="Start typing, or share the link and code together."
              tips
            />
          )}
          {auth && (
            <LockScreen
              error={auth.error}
              responseId={auth.responseId}
              homeHref={homeHref()}
              onSubmit={(password) => client.current?.authenticate(password)}
            />
          )}
          <Editor
            theme={colorMode === "dark" ? DARK_THEME : LIGHT_THEME}
            language={language}
            beforeMount={defineThemes}
            options={{
              automaticLayout: true,
              fontFamily: `"Geist Mono Variable", ui-monospace, monospace`,
              fontSize: 13.5,
              lineHeight: 22,
              minimap: { enabled: false },
              bracketPairColorization: { enabled: false },
              matchBrackets: "near",
              renderLineHighlight: "line",
              // B4: smooth caret movement, like the cursors on the website.
              cursorBlinking: "smooth",
              cursorSmoothCaretAnimation: "on",
              scrollbar: {
                verticalScrollbarSize: 10,
                horizontalScrollbarSize: 10,
              },
              overviewRulerBorder: false,
              hideCursorInOverviewRuler: true,
              // Room above the first line for collaborators' name labels.
              padding: { top: 16, bottom: 24 },
            }}
            onMount={(editor, monaco) => {
              setEditor(editor);
              editor.addCommand(
                monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS,
                showAutosaved,
              );
              editor.onDidPaste((event) => {
                const model = editor.getModel();
                if (model) detectOnPaste(model.getValueInRange(event.range));
              });
              // A handle for manual and automated testing in development.
              if (import.meta.env.DEV) {
                (window as unknown as { cocodeEditor: unknown }).cocodeEditor =
                  editor;
              }
            }}
          />
        </Box>
      </Flex>
      <CommandPalette
        isOpen={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        commands={commands}
        placeholder="Copy link, language, follow, download…"
      />
    </Flex>
  );
}

/** Describes how long this server keeps pads, for the sidebar. */
function storageNoteFor(persistent: boolean, keepDays: number): string {
  const days = `${keepDays} ${keepDays === 1 ? "day" : "days"}`;
  if (persistent && keepDays === 0) return "It's saved on the server.";
  if (persistent)
    return `It's saved on the server and deleted after ${days} without edits.`;
  return `It's kept for ${days} after everyone leaves, and lost if the server restarts.`;
}

/** Shows a toast for a notice from the collaboration client. */
function showNotice(toast: ReturnType<typeof useToast>, notice: Notice) {
  switch (notice.type) {
    case "too-large":
      toast({
        id: "too-large",
        title: "That's too much text",
        description: `Pads are limited to ${notice.max.toLocaleString()} characters, so the change was undone.`,
        status: "warning",
        duration: 6000,
        isClosable: true,
      });
      break;
    case "rejected":
      toast({
        title: "An edit couldn't be saved",
        description: "The pad has been resynchronized with the server.",
        status: "warning",
        duration: 6000,
        isClosable: true,
      });
      break;
    case "password-error":
      toast({
        title: "Couldn't update the password",
        description: notice.message,
        status: "warning",
        duration: 6000,
        isClosable: true,
      });
      break;
    case "conflict":
      toast({
        title: "Reconnected with different content",
        description: (
          <>
            Some of your recent edits may not have reached the server before it
            reconnected. You can copy your previous version to recover them.
            <Button
              mt={2}
              size="sm"
              display="block"
              variant="outline"
              onClick={() => navigator.clipboard.writeText(notice.localText)}
            >
              Copy my previous version
            </Button>
          </>
        ),
        status: "warning",
        duration: null,
        isClosable: true,
      });
      break;
  }
}

export default Pad;
