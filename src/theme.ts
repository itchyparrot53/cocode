import { type ThemeConfig, extendTheme } from "@chakra-ui/react";

/**
 * Visual language: a calm, light canvas with oversized tight type (light
 * mode), and a quiet charcoal for long editing sessions (dark mode). One
 * accent: lime.
 *
 * Shape rule: interactive controls (buttons, inputs, pills) are fully rounded;
 * containers (windows, tiles, popovers, menus) use a 14px radius.
 */

const config: ThemeConfig = {
  initialColorMode: "dark",
  useSystemColorMode: false,
};

const sans = `"Geist Variable", ui-sans-serif, system-ui, sans-serif`;
const mono = `"Geist Mono Variable", ui-monospace, SFMono-Regular, Menlo, monospace`;

export const theme = extendTheme({
  config,
  fonts: { heading: sans, body: sans, mono },
  radii: { container: "14px" },
  colors: {
    lime: {
      50: "#f6fde6",
      100: "#ecfbc9",
      200: "#dcf79c",
      300: "#cff582",
      400: "#c6f36b",
      500: "#aee04a",
      600: "#86b32e",
      700: "#63861f",
      800: "#486118",
      900: "#334512",
    },
  },
  semanticTokens: {
    colors: {
      canvas: { default: "#f3f3f0", _dark: "#0f0f11" },
      surface: { default: "#fbfbf9", _dark: "#141417" },
      raised: { default: "#fefefd", _dark: "#1b1b1f" },
      hover: { default: "#ebebe6", _dark: "#232328" },
      line: { default: "#e1e1db", _dark: "#27272c" },
      fg: { default: "#17171b", _dark: "#ececea" },
      muted: { default: "#5b5b63", _dark: "#a2a2aa" },
      faint: { default: "#8b8b93", _dark: "#6e6e76" },
      accent: { default: "#c6f36b", _dark: "#c6f36b" },
      onAccent: { default: "#17171b", _dark: "#17171b" },
      primary: { default: "#17171b", _dark: "#ececea" },
      onPrimary: { default: "#fbfbf9", _dark: "#111113" },
      focus: { default: "#17171b", _dark: "#c6f36b" },
      "chakra-border-color": { default: "#e1e1db", _dark: "#27272c" },
      "chakra-placeholder-color": { default: "#8b8b93", _dark: "#6e6e76" },
    },
  },
  styles: {
    global: {
      "html, body, #root": { height: "100%" },
      body: {
        bg: "canvas",
        color: "fg",
        WebkitFontSmoothing: "antialiased",
        MozOsxFontSmoothing: "grayscale",
        overscrollBehavior: "none",
      },
      "::selection": { bg: "lime.300", color: "#17171b" },
      ":focus-visible": {
        outline: "2px solid var(--chakra-colors-focus)",
        outlineOffset: "2px",
      },
    },
  },
  shadows: {
    outline: "0 0 0 2px var(--chakra-colors-focus)",
  },
  components: {
    Button: {
      baseStyle: {
        rounded: "full",
        fontWeight: 500,
        letterSpacing: "-0.01em",
        transitionProperty: "background, color, opacity, transform",
        transitionDuration: "180ms",
        _active: { transform: "scale(0.98)" },
      },
      variants: {
        primary: {
          bg: "primary",
          color: "onPrimary",
          _hover: { opacity: 0.88, _disabled: { bg: "primary" } },
        },
        accent: {
          bg: "accent",
          color: "onAccent",
          _hover: { bg: "lime.300" },
        },
        outline: {
          bg: "raised",
          color: "fg",
          borderColor: "line",
          _hover: { bg: "hover" },
          _active: { bg: "hover" },
        },
        ghost: {
          color: "fg",
          _hover: { bg: "hover" },
          _active: { bg: "hover" },
        },
      },
    },
    Input: {
      variants: {
        pill: {
          field: {
            rounded: "full",
            bg: "raised",
            border: "1px solid",
            borderColor: "line",
            color: "fg",
            _placeholder: { color: "faint" },
            _hover: { borderColor: "faint" },
            _focusVisible: {
              borderColor: "focus",
              boxShadow: "0 0 0 1px var(--chakra-colors-focus)",
            },
            _invalid: {
              borderColor: "red.500",
              _focusVisible: {
                borderColor: "red.500",
                boxShadow: "0 0 0 1px var(--chakra-colors-red-500)",
              },
            },
          },
        },
      },
    },
    Select: {
      variants: {
        pill: {
          field: {
            rounded: "full",
            bg: "raised",
            border: "1px solid",
            borderColor: "line",
            color: "fg",
            _hover: { borderColor: "faint" },
          },
        },
      },
    },
    Popover: {
      baseStyle: {
        content: {
          bg: "raised",
          borderColor: "line",
          rounded: "container",
          boxShadow: "0 12px 40px -12px rgba(23, 23, 27, 0.25)",
        },
        header: { borderColor: "line" },
        footer: { borderColor: "line" },
        arrow: { bg: "raised" },
      },
    },
    Modal: {
      baseStyle: {
        dialog: { bg: "raised", rounded: "container" },
      },
    },
    // Toasts: one neutral surface for every status, with the icon carrying the
    // status colour.
    Alert: {
      variants: {
        solid: (props: { status?: string }) => ({
          container: {
            bg: "primary",
            color: "onPrimary",
            rounded: "container",
            boxShadow: "0 16px 40px -16px rgba(23, 23, 27, 0.45)",
          },
          icon: {
            color:
              props.status === "warning"
                ? "orange.300"
                : props.status === "error"
                  ? "red.300"
                  : "lime.400",
          },
          title: { fontWeight: 600, letterSpacing: "-0.01em" },
          description: { opacity: 0.85 },
        }),
      },
    },
    Tooltip: {
      baseStyle: {
        bg: "primary",
        color: "onPrimary",
        rounded: "md",
        fontSize: "xs",
        px: 2,
        py: 1,
      },
    },
  },
});
