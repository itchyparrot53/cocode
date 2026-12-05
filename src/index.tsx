import { ChakraProvider, ColorModeScript } from "@chakra-ui/react";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "rustpad-wasm";

import App from "./App";
import "./index.css";
import { theme } from "./theme";

// Carry over the dark mode preference from the previous UI.
const legacyDarkMode = localStorage.getItem("darkMode");
if (legacyDarkMode !== null) {
  if (localStorage.getItem("chakra-ui-color-mode") === null) {
    localStorage.setItem(
      "chakra-ui-color-mode",
      legacyDarkMode === "true" ? "dark" : "light",
    );
  }
  localStorage.removeItem("darkMode");
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ColorModeScript initialColorMode={theme.config.initialColorMode} />
    <ChakraProvider theme={theme}>
      <App />
    </ChakraProvider>
  </StrictMode>,
);
