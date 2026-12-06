import { Flex } from "@chakra-ui/react";
import { Suspense, lazy } from "react";

import Home from "./Home";
import PadOverlay from "./PadOverlay";
import useHash from "./useHash";

// The editor, Monaco and the sync engine load only when a pad is opened.
const Pad = lazy(() => import("./Pad"));

/** Shows the welcome page at the root, and a pad at `#<id>`. */
function App() {
  const id = useHash();
  if (!id) return <Home />;
  return (
    <Suspense
      fallback={
        <Flex h="100dvh" position="relative" bg="canvas">
          <PadOverlay mood="sleepy" title="Loading the editor" field />
        </Flex>
      }
    >
      <Pad key={id} id={id} />
    </Suspense>
  );
}

export default App;
