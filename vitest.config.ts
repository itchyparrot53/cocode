import { fileURLToPath } from "node:url";
import { defineConfig, mergeConfig } from "vitest/config";

import viteConfig from "./vite.config";

export default mergeConfig(
  viteConfig,
  defineConfig({
    resolve: {
      // Tests run in Node, so use the Node build of the WebAssembly module:
      // wasm-pack build cocode-wasm --target nodejs --out-dir pkg-node
      alias: {
        "cocode-wasm": fileURLToPath(
          new URL("./cocode-wasm/pkg-node/cocode_wasm.js", import.meta.url),
        ),
      },
    },
    test: {
      environment: "jsdom",
      include: ["src/**/*.test.ts"],
    },
  }),
);
