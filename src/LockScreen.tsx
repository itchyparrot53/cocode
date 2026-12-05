import {
  Box,
  Button,
  Flex,
  Heading,
  Icon,
  Input,
  Link,
  Text,
  useColorModeValue,
} from "@chakra-ui/react";
import { FormEvent, useEffect, useState } from "react";
import { PiLockSimpleBold } from "react-icons/pi";

import type { AuthError } from "./cocode";

type LockScreenProps = {
  /** Why the last attempt failed, if it did. */
  error: AuthError | null;
  /** Changes on every server response, so the form can stop waiting. */
  responseId: number;
  onSubmit: (password: string) => void;
  homeHref: string;
};

/** Covers the editor until the pad's password is entered. */
function LockScreen({
  error,
  responseId,
  onSubmit,
  homeHref,
}: LockScreenProps) {
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const errorColor = useColorModeValue("red.600", "red.300");

  useEffect(() => setSubmitting(false), [responseId]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!password || submitting) return;
    setSubmitting(true);
    onSubmit(password);
  }

  const message =
    error === "wrong"
      ? "That password isn't right."
      : error === "too-many"
        ? "Too many attempts on this pad. Wait a minute and try again."
        : null;

  return (
    <Flex
      position="absolute"
      inset={0}
      zIndex={2}
      bg="surface"
      align="center"
      justify="center"
      p={6}
    >
      <Box
        as="form"
        onSubmit={handleSubmit}
        w="full"
        maxW="360px"
        className="rise"
      >
        <Flex
          w={11}
          h={11}
          rounded="full"
          bg="hover"
          align="center"
          justify="center"
          mb={6}
        >
          <Icon as={PiLockSimpleBold} boxSize={5} />
        </Flex>
        <Heading
          as="h1"
          fontSize="3xl"
          letterSpacing="-0.035em"
          fontWeight={600}
        >
          This pad is locked
        </Heading>
        <Text color="muted" mt={2}>
          Enter its password to open it.
        </Text>
        <Text
          as="label"
          htmlFor="pad-password"
          display="block"
          fontSize="sm"
          fontWeight={500}
          color="muted"
          mt={7}
          mb={2}
        >
          Password
        </Text>
        <Input
          id="pad-password"
          type="password"
          variant="pill"
          size="lg"
          autoFocus
          autoComplete="current-password"
          value={password}
          isInvalid={!!message}
          aria-describedby={message ? "pad-password-error" : undefined}
          onChange={(event) => setPassword(event.target.value)}
        />
        {message && (
          <Text
            id="pad-password-error"
            role="alert"
            fontSize="sm"
            color={errorColor}
            mt={2}
            pl={1}
          >
            {message}
          </Text>
        )}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          w="full"
          mt={5}
          isLoading={submitting}
          isDisabled={!password}
        >
          Unlock
        </Button>
        <Link
          href={homeHref}
          display="inline-block"
          mt={5}
          fontSize="sm"
          color="muted"
        >
          Back to home
        </Link>
      </Box>
    </Flex>
  );
}

export default LockScreen;
