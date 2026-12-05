import Home from "./Home";
import Pad from "./Pad";
import useHash from "./useHash";

/** Shows the welcome page at the root, and a pad at `#<id>`. */
function App() {
  const id = useHash();
  return id ? <Pad key={id} id={id} /> : <Home />;
}

export default App;
