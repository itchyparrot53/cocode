import { Box, HStack, Text } from "@chakra-ui/react";

export type Connection = "connected" | "disconnected";

type ConnectionStatusProps = {
  connection: Connection;
};

/** Live / reconnecting indicator for the pad's connection. */
function ConnectionStatus({ connection }: ConnectionStatusProps) {
  const live = connection === "connected";
  return (
    <HStack spacing={1.5} role="status" aria-live="polite">
      <Box
        w="7px"
        h="7px"
        rounded="full"
        bg={live ? "lime.500" : "faint"}
        // B8: the website's soft ring when live; a pulse while reconnecting.
        className={live ? "live-ring" : "breathe"}
      />
      <Text fontSize="sm" color="muted" display={{ base: "none", md: "block" }}>
        {live ? "Live" : "Reconnecting"}
      </Text>
    </HStack>
  );
}

export default ConnectionStatus;
