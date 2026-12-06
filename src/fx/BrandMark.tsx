import { useColorModeValue } from "@chakra-ui/react";

/** The CoCode mark (Coco's face in a rounded tile), as on the website. */
function BrandMark({ size = 22 }: { size?: number }) {
  const tile = useColorModeValue("#17171b", "#1b1b1f");
  return (
    <svg
      viewBox="0 0 256 256"
      width={size}
      height={size}
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <rect x="16" y="40" width="224" height="200" rx="72" fill={tile} />
      <circle cx="184" cy="28.8" r="20.8" fill="#c6f36b" />
      <rect x="80" y="96" width="28.8" height="64" rx="9.6" fill="#c6f36b" />
      <rect x="147.2" y="96" width="28.8" height="64" rx="9.6" fill="#c6f36b" />
      <rect x="100" y="184" width="56" height="16" rx="8" fill="#c6f36b" />
    </svg>
  );
}

export default BrandMark;
