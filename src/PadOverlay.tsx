import { Flex, HStack, Kbd, Text } from "@chakra-ui/react";

import { MOD_KEY } from "./CommandPalette";
import CodeField from "./fx/CodeField";
import Mascot from "./mascot/Mascot";
import type { Mood } from "./mascot/coco";

type PadOverlayProps = {
  mood: Mood;
  title: string;
  hint?: string;
  /** Opaque overlays hide the editor; others let clicks through to it. */
  opaque?: boolean;
  /** B6: a calm code field behind Coco. On by default for opaque overlays. */
  field?: boolean;
  /** B7: keyboard hints for an empty pad. */
  tips?: boolean;
};

/** Coco, centred over the editor, for loading and empty states. */
function PadOverlay({
  mood,
  title,
  hint,
  opaque = false,
  field = opaque,
  tips = false,
}: PadOverlayProps) {
  return (
    <Flex
      position="absolute"
      inset={0}
      zIndex={1}
      direction="column"
      align="center"
      justify="center"
      textAlign="center"
      px={6}
      bg={opaque ? "surface" : undefined}
      pointerEvents={opaque ? "auto" : "none"}
      overflow="hidden"
    >
      {field && <CodeField calm avoid=".field-avoid" />}
      <Flex
        direction="column"
        align="center"
        className="rise"
        position="relative"
      >
        <Mascot cols={36} fontSize={8} mood={mood} interactive={false} mb={4} />
        <Text fontWeight={600} letterSpacing="-0.02em" className="field-avoid">
          {title}
        </Text>
        {hint && (
          <Text
            fontSize="sm"
            color="muted"
            mt={1}
            maxW="36ch"
            className="field-avoid"
          >
            {hint}
          </Text>
        )}
        {tips && (
          <HStack
            spacing={2}
            mt={5}
            flexWrap="wrap"
            justify="center"
            fontSize="xs"
            color="faint"
            display={{ base: "none", md: "flex" }}
          >
            <Tip keys={[MOD_KEY, "K"]} text="commands" />
            <Tip
              keys={[MOD_KEY, "V"]}
              text="paste, and the language is detected"
            />
          </HStack>
        )}
      </Flex>
    </Flex>
  );
}

function Tip({ keys, text }: { keys: string[]; text: string }) {
  return (
    <HStack
      spacing={1.5}
      px={2.5}
      py={1}
      rounded="full"
      border="1px solid"
      borderColor="line"
      bg="surface"
    >
      {keys.map((k) => (
        <Kbd key={k}>{k}</Kbd>
      ))}
      <Text>{text}</Text>
    </HStack>
  );
}

export default PadOverlay;
