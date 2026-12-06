import {
  Box,
  Button,
  Flex,
  Grid,
  HStack,
  Heading,
  Icon,
  IconButton,
  Image,
  Input,
  Link,
  Text,
  useBreakpointValue,
  useColorMode,
  useColorModeValue,
} from "@chakra-ui/react";
import { FormEvent, useState } from "react";
import {
  PiArrowRightBold,
  PiLockSimpleBold,
  PiMoonBold,
  PiSunBold,
  PiXBold,
} from "react-icons/pi";

import Mascot from "./mascot/Mascot";
import { timeAgo, useRecentPads } from "./recentPads";
import { generateFreeId, parsePadInput } from "./useHash";

function openPad(id: string) {
  window.location.hash = id;
}

/** The welcome page shown at the site root. */
function Home() {
  const { colorMode, toggleColorMode } = useColorMode();
  const { pads, forget } = useRecentPads();
  const [joinValue, setJoinValue] = useState("");
  const [joinError, setJoinError] = useState(false);
  const [creating, setCreating] = useState(false);
  const errorColor = useColorModeValue("red.600", "red.300");
  const mascotSize = useBreakpointValue({ base: 8, md: 10, lg: 12 }) ?? 10;

  function handleJoin(event: FormEvent) {
    event.preventDefault();
    const id = parsePadInput(joinValue);
    if (id) {
      openPad(id);
    } else {
      setJoinError(true);
    }
  }

  return (
    <Box minH="100dvh" bg="canvas" overflowX="hidden">
      <Flex
        as="header"
        maxW="1240px"
        mx="auto"
        h="64px"
        px={{ base: 5, md: 8 }}
        align="center"
        justify="space-between"
      >
        <Text fontWeight={600} letterSpacing="-0.03em" fontSize="19px">
          CoCode
        </Text>
        <HStack spacing={1}>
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

      <Box as="main" maxW="1240px" mx="auto" px={{ base: 5, md: 8 }}>
        {/* Above the preview's glow, which extends upward behind the CTAs. */}
        <Box
          pt={{ base: 6, md: 10 }}
          position="relative"
          zIndex={1}
          textAlign="center"
        >
          <Mascot
            cols={48}
            fontSize={mascotSize}
            mb={{ base: 4, md: 6 }}
            className="rise"
          />
          <Box>
            <Heading
              as="h1"
              className="rise"
              fontSize={{ base: "44px", sm: "56px", lg: "76px" }}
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
              className="rise"
              style={{ "--i": 1 } as React.CSSProperties}
              mt={6}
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
              className="rise"
              style={{ "--i": 2 } as React.CSSProperties}
              mt={9}
              gap={{ base: 6, md: 4 }}
              direction={{ base: "column", md: "row" }}
              align={{ base: "stretch", md: "flex-end" }}
              justify="center"
              textAlign="left"
            >
              <Button
                variant="primary"
                size="lg"
                h="52px"
                px={7}
                rightIcon={<Icon as={PiArrowRightBold} />}
                isLoading={creating}
                onClick={async () => {
                  setCreating(true);
                  openPad(await generateFreeId());
                }}
              >
                New pad
              </Button>

              <Box
                as="form"
                onSubmit={handleJoin}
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
                  Join a pad
                </Text>
                <Flex
                  align="center"
                  bg="raised"
                  border="1px solid"
                  borderColor={joinError ? "red.500" : "line"}
                  rounded="full"
                  h="52px"
                  pl={5}
                  pr={1.5}
                  _focusWithin={{
                    borderColor: joinError ? "red.500" : "focus",
                    boxShadow: `0 0 0 1px var(--chakra-colors-${joinError ? "red-500" : "focus"})`,
                  }}
                >
                  <Input
                    id="join"
                    variant="unstyled"
                    placeholder="Paste a link or code"
                    _placeholder={{ color: "faint" }}
                    value={joinValue}
                    autoComplete="off"
                    spellCheck={false}
                    aria-invalid={joinError}
                    aria-describedby={joinError ? "join-error" : undefined}
                    onChange={(event) => {
                      setJoinValue(event.target.value);
                      setJoinError(false);
                    }}
                  />
                  <Button type="submit" variant="outline" h="40px" px={5}>
                    Join
                  </Button>
                </Flex>
                {joinError && (
                  <Text
                    id="join-error"
                    role="alert"
                    fontSize="sm"
                    color={errorColor}
                    mt={2}
                    pl={1}
                  >
                    That doesn't look like a pad link or code.
                  </Text>
                )}
              </Box>
            </Flex>
          </Box>
        </Box>

        <Preview />

        {pads.length > 0 && (
          <Box as="section" mt={{ base: 20, md: 28 }} aria-labelledby="recent">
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
                  position="relative"
                  role="group"
                  bg="raised"
                  border="1px solid"
                  borderColor="line"
                  rounded="container"
                  transition="border-color 180ms, transform 180ms"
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
                        fontSize="lg"
                        letterSpacing="-0.04em"
                        noOfLines={1}
                      >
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
        py={10}
        mt={{ base: 16, md: 24 }}
      >
        <Text fontSize="sm" color="muted">
          Open source under the MIT licence.{" "}
          <Link
            href="https://github.com/itchyparrot53/cocode"
            isExternal
            fontWeight={500}
            color="fg"
            textDecoration="underline"
            textUnderlineOffset="3px"
          >
            View the code
          </Link>
        </Text>
      </Box>
    </Box>
  );
}

/** A real screenshot of the editor, framed as an app window. */
function Preview() {
  const src = useColorModeValue("preview-light.jpg", "preview-dark.jpg");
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
      mt={{ base: 14, md: 20 }}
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
          >
            cocode
          </Text>
        </Flex>
        <Image
          src={src}
          alt="A CoCode pad with Rust code, the list of people editing, and the language picker."
          w="full"
          aspectRatio={1440 / 860}
          objectFit="cover"
          objectPosition="top"
          loading="eager"
        />
      </Box>
    </Box>
  );
}

export default Home;
