import {
  Box,
  Button,
  Flex,
  HStack,
  Input,
  Kbd,
  Modal,
  ModalContent,
  ModalOverlay,
  Text,
} from "@chakra-ui/react";
import { useEffect, useMemo, useRef, useState } from "react";

/** One thing the palette can do. */
export type Command = {
  label: string;
  /** Shown on the right: a shortcut, a section or a value. */
  hint?: string;
  /** Extra words to match when searching. */
  keywords?: string;
  /** Only listed when the search matches it (for long lists like languages). */
  searchOnly?: boolean;
  run: () => void;
};

const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
export const MOD_KEY = isMac ? "⌘" : "Ctrl";

/**
 * Opens on ⌘K / Ctrl K anywhere on the page, including inside the editor
 * (the listener runs in the capture phase, before Monaco sees the key).
 */
export function usePaletteShortcut(toggle: () => void) {
  const ref = useRef(toggle);
  ref.current = toggle;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        event.stopPropagation();
        ref.current();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
}

/** The ⌘K chip for headers, hidden on touch screens. */
export function PaletteButton({ onClick }: { onClick: () => void }) {
  return (
    <Button
      size="sm"
      variant="ghost"
      px={2}
      onClick={onClick}
      aria-label="Open the command palette"
      display={{ base: "none", md: "inline-flex" }}
      sx={{ "@media (hover: none)": { display: "none" } }}
    >
      <HStack spacing={1} color="muted">
        <Kbd>{MOD_KEY}</Kbd>
        <Kbd>K</Kbd>
      </HStack>
    </Button>
  );
}

type CommandPaletteProps = {
  isOpen: boolean;
  onClose: () => void;
  commands: Command[];
  placeholder?: string;
};

/** A searchable list of commands (A10, B2). */
function CommandPalette({
  isOpen,
  onClose,
  commands,
  placeholder = "Type a command…",
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setActive(0);
    }
  }, [isOpen]);

  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return commands.filter((c) => {
      if (!words.length) return !c.searchOnly;
      const text =
        `${c.label} ${c.hint ?? ""} ${c.keywords ?? ""}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }, [commands, query]);

  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-i="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const run = (i: number) => {
    const command = shown[i];
    if (!command) return;
    onClose();
    // After the modal returns focus, so commands can move focus themselves.
    setTimeout(command.run, 0);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      initialFocusRef={inputRef}
      motionPreset="slideInBottom"
    >
      <ModalOverlay backdropFilter="blur(4px)" />
      <ModalContent
        mt="12vh"
        mx={4}
        maxW="560px"
        overflow="hidden"
        border="1px solid"
        borderColor="line"
        boxShadow="0 40px 120px -20px rgba(0,0,0,0.6)"
      >
        <Flex
          align="center"
          gap={3}
          px={4}
          py={3}
          borderBottom="1px solid"
          borderColor="line"
        >
          <Text fontFamily="mono" color="lime.500" fontWeight={500} aria-hidden>
            &gt;
          </Text>
          <Input
            ref={inputRef}
            variant="unstyled"
            fontSize="md"
            placeholder={placeholder}
            value={query}
            role="combobox"
            aria-expanded
            aria-controls="palette-list"
            aria-activedescendant={
              shown.length ? `palette-${active}` : undefined
            }
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                const n = Math.max(1, shown.length);
                setActive(
                  (a) => (a + (event.key === "ArrowDown" ? 1 : -1) + n) % n,
                );
              } else if (event.key === "Enter") {
                event.preventDefault();
                run(active);
              }
            }}
          />
        </Flex>
        <Box
          ref={listRef}
          id="palette-list"
          role="listbox"
          maxH="min(52vh, 420px)"
          overflowY="auto"
          p={1.5}
        >
          {shown.length === 0 && (
            <Text px={3} py={4} fontSize="sm" color="faint">
              Nothing matches.
            </Text>
          )}
          {shown.map((command, i) => (
            <Flex
              key={`${command.label}-${i}`}
              id={`palette-${i}`}
              data-i={i}
              role="option"
              aria-selected={i === active}
              align="center"
              justify="space-between"
              gap={3}
              px={3}
              py={2.5}
              rounded="lg"
              cursor="pointer"
              fontSize="sm"
              bg={i === active ? "hover" : undefined}
              color={i === active ? "fg" : "muted"}
              onPointerMove={() => i !== active && setActive(i)}
              onClick={() => run(i)}
            >
              <Text noOfLines={1}>{command.label}</Text>
              {command.hint && (
                <Text
                  fontFamily="mono"
                  fontSize="xs"
                  color={i === active ? "lime.500" : "faint"}
                  flexShrink={0}
                >
                  {command.hint}
                </Text>
              )}
            </Flex>
          ))}
        </Box>
        <HStack
          spacing={4}
          px={4}
          py={2}
          borderTop="1px solid"
          borderColor="line"
          fontFamily="mono"
          fontSize="11px"
          color="faint"
        >
          <Text>
            <Kbd>↑</Kbd> <Kbd>↓</Kbd> move
          </Text>
          <Text>
            <Kbd>↵</Kbd> run
          </Text>
          <Text>
            <Kbd>esc</Kbd> close
          </Text>
        </HStack>
      </ModalContent>
    </Modal>
  );
}

export default CommandPalette;
