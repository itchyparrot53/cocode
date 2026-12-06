import {
  Box,
  Button,
  Flex,
  Grid,
  HStack,
  Heading,
  Icon,
  IconButton,
  Input,
  Link,
  Text,
  Tooltip,
  useBreakpointValue,
  useColorMode,
  useColorModeValue,
} from "@chakra-ui/react";
import {
  FormEvent,
  PointerEvent as ReactPointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  PiArrowRightBold,
  PiArrowsClockwiseBold,
  PiLockSimpleBold,
  PiMoonBold,
  PiSunBold,
  PiXBold,
} from "react-icons/pi";

import { version } from "../package.json";
import CommandPalette, {
  Command,
  PaletteButton,
  usePaletteShortcut,
} from "./CommandPalette";
import BrandMark from "./fx/BrandMark";
import CodeField from "./fx/CodeField";
import LivePad from "./fx/LivePad";
import PointerGlow from "./fx/PointerGlow";
import Wordmark from "./fx/Wordmark";
import Mascot from "./mascot/Mascot";
import { timeAgo, useRecentPads } from "./recentPads";
import {
  PadStatus,
  checkPad,
  generateFreeId,
  generateId,
  parsePadInput,
} from "./useHash";

const SITE = "https://itchyparrot53.github.io/cocode/";
const REPO = "https://github.com/itchyparrot53/cocode";

function openPad(id: string) {
  window.location.hash = id;
}

/** A9: moves a card's spotlight to the pointer. */
function spotlight(event: ReactPointerEvent<HTMLElement>) {
  const el = event.currentTarget;
  const box = el.getBoundingClientRect();
  el.style.setProperty("--mx", `${event.clientX - box.left}px`);
  el.style.setProperty("--my", `${event.clientY - box.top}px`);
}

/** The welcome page shown at the site root. */
function Home() {
  const { colorMode, toggleColorMode } = useColorMode();
  const { pads, forget } = useRecentPads();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shockKey, setShockKey] = useState(0);
  const mascotSize = useBreakpointValue({ base: 8, md: 9, lg: 10 }) ?? 9;
  const openInput = useRef<HTMLInputElement>(null);
  const labelColor = useColorModeValue("lime.700", "lime.400");

  // A6: the link New pad will open, shown before it's clicked.
  const [nextId, setNextId] = useState(generateId);
  const [creating, setCreating] = useState(false);
  async function newPad(id = nextId) {
    setCreating(true);
    openPad(await generateFreeId(id));
  }

  usePaletteShortcut(() => setPaletteOpen((open) => !open));

  const commands = useMemo<Command[]>(
    () => [
      { label: "New pad", hint: `/#${nextId}`, run: () => newPad() },
      {
        label: "Open a pad by name or link…",
        keywords: "join room",
        run: () => openInput.current?.focus(),
      },
      ...pads.map((pad) => ({
        label: `Open ${pad.id}`,
        hint: `recent · ${timeAgo(pad.lastOpened)}`,
        keywords: pad.language,
        run: () => openPad(pad.id),
      })),
      {
        label:
          colorMode === "dark" ? "Switch to light mode" : "Switch to dark mode",
        hint: "theme",
        run: toggleColorMode,
      },
      { label: "About CoCode", hint: "website", run: () => window.open(SITE) },
      { label: "View the code", hint: "github", run: () => window.open(REPO) },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nextId, pads, colorMode],
  );

  return (
    <Box minH="100dvh" bg="canvas" overflowX="hidden" position="relative">
      <PointerGlow />
      <Flex
        as="header"
        maxW="1240px"
        mx="auto"
        h="64px"
        px={{ base: 5, md: 8 }}
        align="center"
        justify="space-between"
        position="relative"
        zIndex={2}
      >
        {/* A1 */}
        <HStack spacing={2.5}>
          <BrandMark size={24} />
          <Text fontWeight={600} letterSpacing="-0.03em" fontSize="19px">
            CoCode
          </Text>
        </HStack>
        <HStack spacing={1}>
          <PaletteButton onClick={() => setPaletteOpen(true)} />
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

      {/* A2: the field spans the full width behind the hero. */}
      <Box
        as="section"
        position="relative"
        zIndex={1}
        pt={{ base: 4, md: 6 }}
        pb={{ base: 4, md: 8 }}
        className="no-glow"
      >
        <CodeField avoid=".field-avoid" shockKey={shockKey || undefined} />
        <Flex
          direction="column"
          align="center"
          textAlign="center"
          maxW="1240px"
          mx="auto"
          px={{ base: 5, md: 8 }}
          position="relative"
        >
          <StatusPill />
          <Mascot
            cols={48}
            fontSize={mascotSize}
            mt={{ base: 4, md: 5 }}
            mb={{ base: 3, md: 4 }}
            className="rise"
            onHop={() => setShockKey(performance.now())}
          />
          <Heading
            as="h1"
            className="rise field-avoid"
            fontSize={{ base: "44px", sm: "56px", lg: "72px" }}
            lineHeight={1}
            letterSpacing="-0.045em"
            fontWeight={600}
          >
            Write code together.
            <Text
              as="span"
              display="block"
              mt={{ base: 2, lg: 3 }}
              fontFamily="mono"
              fontWeight={400}
              // Mono runs wide: scale with the viewport so it stays on one line.
              fontSize="min(1em, 7.4vw)"
              letterSpacing="-0.07em"
              color="muted"
            >
              Just share the link.
            </Text>
          </Heading>

          <Text
            className="rise field-avoid"
            style={{ "--i": 1 } as React.CSSProperties}
            mt={5}
            fontSize={{ base: "md", md: "lg" }}
            color="muted"
            maxW="44ch"
            mx="auto"
            lineHeight={1.55}
          >
            Open a pad and send the link. Everyone edits the same code in real
            time, with no account needed.
          </Text>

          <Flex
            className="rise field-avoid"
            style={{ "--i": 2 } as React.CSSProperties}
            mt={8}
            gap={{ base: 6, md: 4 }}
            direction={{ base: "column", md: "row" }}
            align={{ base: "stretch", md: "flex-start" }}
            justify="center"
            textAlign="left"
            w={{ base: "full", md: "auto" }}
          >
            <NewPad
              id={nextId}
              creating={creating}
              onCreate={() => newPad()}
              onReroll={() => setNextId(generateId())}
            />
            <OpenPad inputRef={openInput} />
          </Flex>
        </Flex>
      </Box>

      <Box as="main" maxW="1240px" mx="auto" px={{ base: 5, md: 8 }}>
        <Preview />

        {pads.length > 0 && (
          <Box as="section" mt={{ base: 20, md: 28 }} aria-labelledby="recent">
            <Text fontFamily="mono" fontSize="sm" color={labelColor} mb={2}>
              [recent]
            </Text>
            <Heading
              id="recent"
              as="h2"
              fontSize={{ base: "2xl", md: "3xl" }}
              letterSpacing="-0.035em"
              fontWeight={600}
              mb={6}
            >
              Pick up where you left off
            </Heading>
            <Grid
              templateColumns={{
                base: "1fr",
                sm: "repeat(2, minmax(0, 1fr))",
                lg: "repeat(3, minmax(0, 1fr))",
              }}
              gap={3}
            >
              {pads.map((pad) => (
                <Box
                  key={pad.id}
                  className="spot"
                  onPointerMove={spotlight}
                  role="group"
                  bg="raised"
                  border="1px solid"
                  borderColor="line"
                  rounded="container"
                  transition="border-color 180ms"
                  _hover={{ borderColor: "faint" }}
                >
                  <Link
                    href={`#${pad.id}`}
                    display="block"
                    p={5}
                    pr={12}
                    _hover={{ textDecoration: "none" }}
                  >
                    <HStack spacing={2}>
                      <Text
                        fontFamily="mono"
                        fontSize="md"
                        letterSpacing="-0.04em"
                        noOfLines={1}
                      >
                        <Text as="span" color="faint">
                          /#
                        </Text>
                        {pad.id}
                      </Text>
                      {pad.locked && (
                        <Icon
                          as={PiLockSimpleBold}
                          color="muted"
                          boxSize={3.5}
                          aria-label="Password protected"
                        />
                      )}
                    </HStack>
                    <Text fontSize="sm" color="muted" mt={1}>
                      {pad.language && pad.language !== "plaintext"
                        ? `${pad.language}, `
                        : ""}
                      opened {timeAgo(pad.lastOpened)}
                    </Text>
                  </Link>
                  <IconButton
                    position="absolute"
                    top={3}
                    right={3}
                    size="xs"
                    variant="ghost"
                    rounded="full"
                    aria-label={`Remove ${pad.id} from recent pads`}
                    icon={<Icon as={PiXBold} />}
                    opacity={{ base: 1, md: 0 }}
                    _groupHover={{ opacity: 1 }}
                    _focusVisible={{ opacity: 1 }}
                    onClick={() => forget(pad.id)}
                  />
                </Box>
              ))}
            </Grid>
          </Box>
        )}
      </Box>

      <Box
        as="footer"
        maxW="1240px"
        mx="auto"
        px={{ base: 5, md: 8 }}
        pt={10}
        pb={8}
        mt={{ base: 16, md: 24 }}
        position="relative"
      >
        <Flex
          justify="space-between"
          align="center"
          gap={4}
          wrap="wrap"
          mb={{ base: 8, md: 10 }}
        >
          <Text fontSize="sm" color="muted">
            Open source under the MIT licence.{" "}
            <Link
              href={REPO}
              isExternal
              fontWeight={500}
              color="fg"
              textDecoration="underline"
              textUnderlineOffset="3px"
            >
              View the code
            </Link>
          </Text>
          <Link href={SITE} isExternal fontSize="sm" color="muted">
            About CoCode
          </Link>
        </Flex>
        {/* A11 */}
        <Wordmark />
      </Box>

      <CommandPalette
        isOpen={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        commands={commands}
        placeholder="New pad, open a pad, recent…"
      />
    </Box>
  );
}

/** A4: which server you're on, and the version. */
function StatusPill() {
  return (
    <HStack
      className="rise field-avoid"
      spacing={2}
      px={3.5}
      py={1.5}
      rounded="full"
      border="1px solid"
      borderColor="line"
      bg="surface"
      fontSize="13px"
      color="muted"
    >
      <Box w="7px" h="7px" rounded="full" bg="lime.500" className="live-ring" />
      <Text noOfLines={1} maxW="52vw">
        {window.location.host || "your server"}
      </Text>
      <Text color="faint" aria-hidden>
        /
      </Text>
      <Text fontFamily="mono">v{version}</Text>
    </HStack>
  );
}

/** A6: New pad, with the link it will open typing out underneath. */
function NewPad({
  id,
  creating,
  onCreate,
  onReroll,
}: {
  id: string;
  creating: boolean;
  onCreate: () => void;
  onReroll: () => void;
}) {
  const [typed, setTyped] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTyped(id.length);
      return;
    }
    setTyped(0);
    let n = 0;
    const timer = window.setInterval(() => {
      n++;
      setTyped(n);
      if (n >= id.length) window.clearInterval(timer);
    }, 38);
    return () => window.clearInterval(timer);
  }, [id]);

  return (
    <Box>
      <Text
        display="block"
        fontSize="sm"
        fontWeight={500}
        color="muted"
        mb={2}
        pl={1}
        visibility={{ base: "hidden", md: "visible" }}
        h={{ base: 0, md: "auto" }}
        aria-hidden
      >
        Start fresh
      </Text>
      <Button
        variant="primary"
        size="lg"
        h="52px"
        px={7}
        w={{ base: "full", md: "auto" }}
        rightIcon={<Icon as={PiArrowRightBold} />}
        isLoading={creating}
        onClick={onCreate}
      >
        New pad
      </Button>
      <HStack spacing={1} mt={2} pl={1} minH="24px">
        <Text
          fontFamily="mono"
          fontSize="xs"
          color="faint"
          noOfLines={1}
          aria-label={`Opens /#${id}`}
        >
          /#
          <Text as="span" color="muted">
            {id.slice(0, typed)}
          </Text>
          {typed < id.length && (
            <Text as="span" className="blink" color="lime.500">
              ▍
            </Text>
          )}
        </Text>
        <Tooltip label="Pick another name">
          <IconButton
            size="xs"
            variant="ghost"
            rounded="full"
            aria-label="Pick another pad name"
            icon={<Icon as={PiArrowsClockwiseBold} />}
            onClick={onReroll}
          />
        </Tooltip>
      </HStack>
    </Box>
  );
}

const STATUS_TEXT: Record<PadStatus, string> = {
  new: "New pad. It's yours to start.",
  "in-use": "This pad has code in it. You'll join whoever's there.",
  locked: "This pad is locked. You'll need its password.",
  unknown: "Opens this pad.",
};

/** A7: one box to open a pad by name or link, saying what will happen. */
function OpenPad({
  inputRef,
}: {
  inputRef: React.RefObject<HTMLInputElement>;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState(false);
  const [status, setStatus] = useState<{ id: string; status: PadStatus }>();
  const errorColor = useColorModeValue("red.600", "red.300");
  const dotColor: Record<PadStatus, string> = {
    new: "lime.500",
    "in-use": "blue.400",
    locked: "orange.400",
    unknown: "faint",
  };

  const id = parsePadInput(value);
  useEffect(() => {
    if (!id) {
      setStatus(undefined);
      return;
    }
    let current = true;
    const timer = window.setTimeout(async () => {
      const result = await checkPad(id);
      if (current) setStatus({ id, status: result });
    }, 300);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [id]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (id) openPad(id);
    else setError(true);
  }

  const shown = status && status.id === id ? status.status : null;

  return (
    <Box
      as="form"
      onSubmit={handleSubmit}
      w={{ base: "full", md: "400px" }}
      noValidate
    >
      <Text
        as="label"
        htmlFor="join"
        display="block"
        fontSize="sm"
        fontWeight={500}
        color="muted"
        mb={2}
        pl={1}
      >
        Open a pad by name
      </Text>
      <Flex
        align="center"
        bg="raised"
        border="1px solid"
        borderColor={error ? "red.500" : "line"}
        rounded="full"
        h="52px"
        pl={5}
        pr={1.5}
        _focusWithin={{
          borderColor: error ? "red.500" : "focus",
          boxShadow: `0 0 0 1px var(--chakra-colors-${error ? "red-500" : "focus"})`,
        }}
      >
        <Text fontFamily="mono" color="faint" mr={1} aria-hidden>
          /#
        </Text>
        <Input
          id="join"
          ref={inputRef}
          variant="unstyled"
          fontFamily="mono"
          fontSize="sm"
          placeholder="team-standup, or paste a link"
          _placeholder={{ color: "faint", fontFamily: "body" }}
          value={value}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={error}
          aria-describedby="join-hint"
          onChange={(event) => {
            setValue(event.target.value);
            setError(false);
          }}
        />
        <Button type="submit" variant="outline" h="40px" px={5}>
          Open
        </Button>
      </Flex>
      <Box id="join-hint" mt={2} pl={1} minH="24px" aria-live="polite">
        {error ? (
          <Text role="alert" fontSize="sm" color={errorColor}>
            That doesn't look like a pad name or link.
          </Text>
        ) : shown ? (
          <HStack spacing={2} fontSize="sm" color="muted">
            <Box w="6px" h="6px" rounded="full" bg={dotColor[shown]} />
            <Text>{STATUS_TEXT[shown]}</Text>
          </HStack>
        ) : (
          <Text fontSize="sm" color="faint">
            Type a name to create it, or join it if it exists.
          </Text>
        )}
      </Box>
    </Box>
  );
}

/** A8: a live pad, framed as an app window. */
function Preview() {
  const glow = useColorModeValue(
    "radial-gradient(38% 48% at 22% 30%, rgba(198, 243, 107, 0.95), transparent 72%), radial-gradient(34% 44% at 78% 22%, rgba(210, 240, 160, 0.85), transparent 72%), radial-gradient(50% 50% at 55% 70%, rgba(220, 232, 205, 0.9), transparent 75%)",
    "radial-gradient(38% 48% at 22% 30%, rgba(198, 243, 107, 0.22), transparent 72%), radial-gradient(34% 44% at 78% 22%, rgba(150, 190, 90, 0.16), transparent 72%)",
  );
  const shadow = useColorModeValue(
    "0 40px 80px -30px rgba(52, 69, 18, 0.35)",
    "0 40px 80px -30px rgba(0, 0, 0, 0.7)",
  );

  return (
    <Box
      className="rise"
      style={{ "--i": 3 } as React.CSSProperties}
      position="relative"
      mt={{ base: 10, md: 14 }}
    >
      <Box
        position="absolute"
        inset={{ base: "-12% -20% 10%", md: "-22% -10% 20%" }}
        bgImage={glow}
        filter="blur(32px)"
        pointerEvents="none"
        aria-hidden
      />
      <Box
        className="tilt-in"
        position="relative"
        bg="surface"
        border="1px solid"
        borderColor="line"
        rounded="container"
        overflow="hidden"
        boxShadow={shadow}
      >
        <Flex
          h="38px"
          align="center"
          px={4}
          borderBottom="1px solid"
          borderColor="line"
          position="relative"
        >
          <HStack spacing={2} aria-hidden>
            {[0, 1, 2].map((i) => (
              <Box key={i} w="11px" h="11px" rounded="full" bg="line" />
            ))}
          </HStack>
          <Text
            position="absolute"
            left="50%"
            transform="translateX(-50%)"
            fontFamily="mono"
            fontSize="xs"
            color="faint"
            noOfLines={1}
          >
            {window.location.host || "cocode"}/#20261206sun-async-kernel
          </Text>
        </Flex>
        <LivePad />
      </Box>
    </Box>
  );
}

export default Home;
