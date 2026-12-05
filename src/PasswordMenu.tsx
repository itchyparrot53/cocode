import {
  Box,
  Button,
  HStack,
  Heading,
  Icon,
  Input,
  Popover,
  PopoverArrow,
  PopoverBody,
  PopoverContent,
  PopoverTrigger,
  Text,
  useDisclosure,
} from "@chakra-ui/react";
import { FormEvent, useRef, useState } from "react";
import { PiLockSimpleBold, PiLockSimpleOpenBold } from "react-icons/pi";

import type { LockState } from "./cocode";

const MIN_CHARS = 4;

type PasswordMenuProps = {
  lock: LockState;
  onSetPassword: (password: string | null) => void;
};

/** Top-bar control for locking a pad with a password. */
function PasswordMenu({ lock, onSetPassword }: PasswordMenuProps) {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const inputRef = useRef<HTMLInputElement>(null);
  const [password, setPassword] = useState("");

  function close() {
    setPassword("");
    onClose();
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (Array.from(password).length < MIN_CHARS) return;
    onSetPassword(password);
    close();
  }

  const tooShort = Array.from(password).length < MIN_CHARS;

  return (
    <Popover
      placement="bottom-end"
      isOpen={isOpen}
      onOpen={onOpen}
      onClose={close}
      initialFocusRef={inputRef}
    >
      <PopoverTrigger>
        <Button
          size="sm"
          variant="ghost"
          leftIcon={
            <Icon as={lock.locked ? PiLockSimpleBold : PiLockSimpleOpenBold} />
          }
          aria-label={
            lock.locked ? "Password settings" : "Lock with a password"
          }
          iconSpacing={{ base: 0, md: 2 }}
        >
          <Box as="span" display={{ base: "none", md: "inline" }}>
            {lock.locked ? "Locked" : "Lock"}
          </Box>
        </Button>
      </PopoverTrigger>
      <PopoverContent w="320px">
        <PopoverArrow />
        <PopoverBody p={5}>
          {!lock.available ? (
            <>
              <Heading as="h2" fontSize="md" fontWeight={600} mb={2}>
                Passwords are off
              </Heading>
              <Text fontSize="sm" color="muted" lineHeight={1.6}>
                This server has no database, so it can't keep passwords across
                restarts. Set SQLITE_URI on the server to turn them on.
              </Text>
            </>
          ) : (
            <Box as="form" onSubmit={handleSubmit}>
              <Heading as="h2" fontSize="md" fontWeight={600} mb={2}>
                {lock.locked ? "This pad is locked" : "Lock this pad"}
              </Heading>
              <Text fontSize="sm" color="muted" lineHeight={1.6}>
                {lock.locked
                  ? "Changing the password asks everyone else here to enter the new one."
                  : "Anyone opening the link will need the password, including people here now."}
              </Text>
              <Text
                as="label"
                htmlFor="new-password"
                display="block"
                fontSize="sm"
                fontWeight={500}
                mt={4}
                mb={2}
              >
                {lock.locked ? "New password" : "Password"}
              </Text>
              <Input
                id="new-password"
                ref={inputRef}
                type="password"
                variant="pill"
                size="sm"
                autoComplete="new-password"
                value={password}
                aria-describedby="new-password-help"
                onChange={(event) => setPassword(event.target.value)}
              />
              <Text
                id="new-password-help"
                fontSize="xs"
                color="muted"
                mt={1.5}
                pl={1}
              >
                At least {MIN_CHARS} characters.
              </Text>
              <HStack spacing={2} mt={4}>
                <Button
                  type="submit"
                  size="sm"
                  variant="primary"
                  flex={1}
                  isDisabled={tooShort}
                >
                  {lock.locked ? "Change password" : "Lock pad"}
                </Button>
                {lock.locked && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      onSetPassword(null);
                      close();
                    }}
                  >
                    Remove
                  </Button>
                )}
              </HStack>
            </Box>
          )}
        </PopoverBody>
      </PopoverContent>
    </Popover>
  );
}

export default PasswordMenu;
