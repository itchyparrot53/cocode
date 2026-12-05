import {
  Box,
  Button,
  Flex,
  Icon,
  Link,
  Select,
  Stack,
  Text,
} from "@chakra-ui/react";
import { PiArrowUpRightBold, PiCodeBold } from "react-icons/pi";

import User from "./User";
import languages from "./languages.json";
import type { UserInfo } from "./rustpad";

export type SidebarProps = {
  language: string;
  currentUser: UserInfo;
  users: Record<number, UserInfo>;
  onLanguageChange: (language: string) => void;
  onLoadSample: () => void;
  onChangeName: (name: string) => void;
  onChangeColor: () => void;
};

const labelStyle = {
  display: "block",
  fontSize: "xs",
  fontWeight: 500,
  color: "muted",
  mb: 2,
} as const;

function Sidebar({
  language,
  currentUser,
  users,
  onLanguageChange,
  onLoadSample,
  onChangeName,
  onChangeColor,
}: SidebarProps) {
  const count = Object.keys(users).length + 1;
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
      <Box mb={7}>
        <Text as="label" htmlFor="language" {...labelStyle}>
          Language
        </Text>
        <Select
          id="language"
          size="sm"
          variant="pill"
          value={language}
          onChange={(event) => onLanguageChange(event.target.value)}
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
            info={currentUser}
            isMe
            onChangeName={onChangeName}
            onChangeColor={onChangeColor}
          />
          {Object.entries(users).map(([id, info]) => (
            <User key={id} info={info} />
          ))}
        </Stack>
      </Box>

      <Box mt="auto" pb={2}>
        <Button
          size="sm"
          variant="outline"
          leftIcon={<Icon as={PiCodeBold} />}
          onClick={onLoadSample}
          mb={4}
        >
          Load example code
        </Button>
        <Text fontSize="xs" color="muted" lineHeight={1.6}>
          Anyone with the link can edit this pad. Changes sync live and are kept
          for a while after everyone leaves.
        </Text>
        <Link
          href="https://github.com/ekzhang/rustpad"
          isExternal
          display="inline-flex"
          alignItems="center"
          gap={1}
          mt={2}
          fontSize="xs"
          fontWeight={500}
        >
          Based on Rustpad <Icon as={PiArrowUpRightBold} boxSize={3} />
        </Link>
      </Box>
    </Flex>
  );
}

export default Sidebar;
