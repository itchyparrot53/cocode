import { Flex, Text } from "@chakra-ui/react";

import Mascot from "./mascot/Mascot";
import type { Mood } from "./mascot/coco";

type PadOverlayProps = {
  mood: Mood;
  title: string;
  hint?: string;
  /** Opaque overlays hide the editor; others let clicks through to it. */
  opaque?: boolean;
};

/** Coco, centred over the editor, for loading and empty states. */
function PadOverlay({ mood, title, hint, opaque = false }: PadOverlayProps) {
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
      className="rise"
    >
      <Mascot cols={36} fontSize={8} mood={mood} interactive={false} mb={4} />
      <Text fontWeight={600} letterSpacing="-0.02em">
        {title}
      </Text>
      {hint && (
        <Text fontSize="sm" color="muted" mt={1} maxW="36ch">
          {hint}
        </Text>
      )}
    </Flex>
  );
}

export default PadOverlay;
