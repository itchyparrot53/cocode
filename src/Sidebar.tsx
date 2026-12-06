import {
  Box,
  Button,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerHeader,
  DrawerOverlay,
  Flex,
  HStack,
  Icon,
  IconButton,
  Link,
  Select,
  Stack,
  Text,
  useDisclosure,
} from "@chakra-ui/react";
import {
  PiArrowUpRightBold,
  PiCodeBold,
  PiDownloadSimpleBold,
  PiListBold,
} from "react-icons/pi";

import User from "./User";
import type { UserInfo } from "./cocode";
import languages from "./languages.json";
import Mascot from "./mascot/Mascot";
import type { Mood } from "./mascot/coco";

export type SidebarProps = {
  language: string;
  currentUser: UserInfo;
  users: Record<number, UserInfo>;
  following: number | null;
  /** How long this server keeps pads, for the footnote. */
  storageNote: string;
  onLanguageChange: (language: string) => void;
  onLoadSample: () => void;
  onDownload: () => void;
  onFollow: (id: number | null) => void;
  onChangeName: (name: string) => void;
  onChangeColor: () => void;
  /** B5: Coco's mood and status line, shown in the desktop sidebar. */
  coco?: { mood: Mood; text: string; hopKey: number };
};

// B9: labels in mono, like the website's section labels.
const labelStyle = {
  display: "block",
  fontFamily: "mono",
  fontSize: "11.5px",
  fontWeight: 400,
  color: "faint",
  textTransform: "lowercase",
  mb: 2,
} as const;

/** Pad controls, shared by the desktop sidebar and the mobile menu. */
function SidebarContent(props: SidebarProps & { idPrefix: string }) {
  const { users, following, idPrefix } = props;
  const count = Object.keys(users).length + 1;
  return (
    <Flex direction="column" h="full">
      <Box mb={7}>
        <Text as="label" htmlFor={`${idPrefix}-language`} {...labelStyle}>
          Language
        </Text>
        <Select
          id={`${idPrefix}-language`}
          size="sm"
          variant="pill"
          value={props.language}
          onChange={(event) => props.onLanguageChange(event.target.value)}
        >
          {languages.map((lang) => (
            <option key={lang} value={lang}>
              {lang}
            </option>
          ))}
        </Select>
      </Box>

      <Box mb={7}>
        <Text as="h2" {...labelStyle}>
          {count === 1 ? "Just you" : `${count} people here`}
        </Text>
        <Stack spacing={0.5} mx={-2}>
          <User
            info={props.currentUser}
            isMe
            onChangeName={props.onChangeName}
            onChangeColor={props.onChangeColor}
          />
          {Object.entries(users).map(([id, info]) => (
            <User
              key={id}
              info={info}
              following={following === Number(id)}
              onFollow={() =>
                props.onFollow(following === Number(id) ? null : Number(id))
              }
            />
          ))}
        </Stack>
      </Box>

      {props.coco && idPrefix === "sidebar" && (
        <Flex
          direction="column"
          align="center"
          mt="auto"
          mb={5}
          py={3}
          rounded="container"
          border="1px solid"
          borderColor="line"
          bg="surface"
        >
          <Mascot
            cols={30}
            fontSize={6.5}
            mood={props.coco.mood}
            hopKey={props.coco.hopKey}
          />
          <Text
            mt={2}
            px={3}
            fontSize="xs"
            color="muted"
            textAlign="center"
            role="status"
            aria-live="polite"
            noOfLines={2}
          >
            {props.coco.text}
          </Text>
        </Flex>
      )}

      <Box mt={props.coco && idPrefix === "sidebar" ? 0 : "auto"} pb={2}>
        <HStack spacing={2} mb={4} flexWrap="wrap">
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Icon as={PiDownloadSimpleBold} />}
            onClick={props.onDownload}
          >
            Download
          </Button>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Icon as={PiCodeBold} />}
            onClick={props.onLoadSample}
          >
            Example code
          </Button>
        </HStack>
        <Text fontSize="xs" color="muted" lineHeight={1.6}>
          Anyone with the link can edit this pad. {props.storageNote}
        </Text>
        <Link
          href="https://itchyparrot53.github.io/cocode/"
          isExternal
          display="inline-flex"
          alignItems="center"
          gap={1}
          mt={2}
          fontSize="xs"
          fontWeight={500}
        >
          About CoCode <Icon as={PiArrowUpRightBold} boxSize={3} />
        </Link>
      </Box>
    </Flex>
  );
}

/** The pad's sidebar, shown on tablet and desktop widths. */
function Sidebar(props: SidebarProps) {
  return (
    <Flex
      as="aside"
      direction="column"
      w={{ md: "232px", lg: "264px" }}
      flexShrink={0}
      display={{ base: "none", md: "flex" }}
      pr={3}
      pl={2}
      pt={1}
      overflowY="auto"
    >
      <SidebarContent {...props} idPrefix="sidebar" />
    </Flex>
  );
}

/** A menu button that opens the same controls in a sheet on phones. */
export function MobileMenu(props: SidebarProps) {
  const { isOpen, onOpen, onClose } = useDisclosure();
  return (
    <>
      <IconButton
        size="sm"
        variant="ghost"
        rounded="full"
        aria-label="Pad menu"
        icon={<Icon as={PiListBold} />}
        display={{ base: "inline-flex", md: "none" }}
        onClick={onOpen}
      />
      <Drawer placement="bottom" isOpen={isOpen} onClose={onClose}>
        <DrawerOverlay />
        <DrawerContent
          bg="raised"
          roundedTop="container"
          maxH="85dvh"
          pb="env(safe-area-inset-bottom)"
        >
          <DrawerCloseButton rounded="full" />
          <DrawerHeader fontSize="md" fontWeight={600} pb={2}>
            Pad settings
          </DrawerHeader>
          <DrawerBody pb={6}>
            <SidebarContent
              {...props}
              idPrefix="mobile"
              onLoadSample={() => {
                onClose();
                props.onLoadSample();
              }}
              onFollow={(id) => {
                onClose();
                props.onFollow(id);
              }}
            />
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </>
  );
}

export default Sidebar;
