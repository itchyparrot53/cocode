import {
  Box,
  Button,
  Flex,
  HStack,
  Icon,
  Input,
  Popover,
  PopoverArrow,
  PopoverBody,
  PopoverContent,
  PopoverTrigger,
  Text,
  useColorModeValue,
  useDisclosure,
} from "@chakra-ui/react";
import { useRef } from "react";
import { PiEyeBold, PiPaletteBold, PiPencilSimpleBold } from "react-icons/pi";

import { UserInfo } from "./cocode";

/** A user's initial in their cursor colour. */
export function Avatar({
  info,
  ring = false,
}: {
  info: UserInfo;
  ring?: boolean;
}) {
  const lightness = useColorModeValue("42%", "62%");
  const initial = info.name
    .replace(/^Anonymous\s+/, "")
    .charAt(0)
    .toUpperCase();
  return (
    <Flex
      w="26px"
      h="26px"
      flexShrink={0}
      rounded="full"
      align="center"
      justify="center"
      bg={`hsl(${info.hue}, 70%, ${lightness})`}
      color="white"
      fontSize="xs"
      fontWeight={600}
      boxShadow={ring ? "0 0 0 2px var(--chakra-colors-canvas)" : undefined}
      aria-hidden
    >
      {initial || "?"}
    </Flex>
  );
}

type UserProps = {
  info: UserInfo;
  isMe?: boolean;
  onChangeName?: (name: string) => void;
  onChangeColor?: () => void;
  /** Whether we're following this collaborator's cursor. */
  following?: boolean;
  onFollow?: () => void;
};

function User({
  info,
  isMe = false,
  onChangeName,
  onChangeColor,
  following = false,
  onFollow,
}: UserProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { isOpen, onOpen, onClose } = useDisclosure();

  const row = (
    <HStack
      as={isMe ? "button" : "div"}
      w="full"
      textAlign="left"
      px={2}
      py={1.5}
      rounded="lg"
      spacing={2.5}
      _hover={isMe ? { bg: "hover" } : undefined}
      onClick={() => isMe && onOpen()}
      aria-label={isMe ? "Edit your name and colour" : undefined}
    >
      <Avatar info={info} />
      <Text fontSize="sm" fontWeight={500} noOfLines={1} flex={1}>
        {info.name}
      </Text>
      {!isMe && onFollow && (
        <Button
          size="xs"
          variant={following ? "accent" : "ghost"}
          leftIcon={<Icon as={PiEyeBold} />}
          aria-pressed={following}
          onClick={onFollow}
        >
          {following ? "Following" : "Follow"}
        </Button>
      )}
      {isMe && (
        <HStack spacing={1} color="faint">
          <Text fontSize="xs">you</Text>
          <Icon as={PiPencilSimpleBold} boxSize={3} />
        </HStack>
      )}
    </HStack>
  );

  if (!isMe) return row;

  return (
    <Popover
      placement="right-start"
      isOpen={isOpen}
      onClose={onClose}
      initialFocusRef={inputRef}
    >
      <PopoverTrigger>
        <Box>{row}</Box>
      </PopoverTrigger>
      <PopoverContent w="260px">
        <PopoverArrow />
        <PopoverBody p={4}>
          <Text
            as="label"
            htmlFor="display-name"
            display="block"
            fontSize="sm"
            fontWeight={500}
            mb={2}
          >
            Your name
          </Text>
          <Input
            id="display-name"
            ref={inputRef}
            variant="pill"
            size="sm"
            mb={3}
            value={info.name}
            maxLength={25}
            onChange={(event) => onChangeName?.(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && onClose()}
          />
          <HStack spacing={2}>
            <Button
              size="sm"
              variant="outline"
              flex={1}
              leftIcon={<Icon as={PiPaletteBold} />}
              onClick={onChangeColor}
            >
              New colour
            </Button>
            <Button size="sm" variant="primary" onClick={onClose}>
              Done
            </Button>
          </HStack>
        </PopoverBody>
      </PopoverContent>
    </Popover>
  );
}

export default User;
