/* The charts with the root font size at 200 % (text-at-double-size). The suite
   stands with the shell (`@umriss-ui/demo/checks/largeText`). */

import { checkLargeText } from "@umriss-ui/demo/checks/largeText";
import { EXAMPLE_ADDRESSES } from "./pages";
import { drawn, open } from "./navigation";

// A chart lays itself out anew after the type has changed, frames later.
checkLargeText({ demo: "charts", open, examples: EXAMPLE_ADDRESSES, rest: drawn });
