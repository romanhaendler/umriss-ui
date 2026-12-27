/* One long word in every text of the demo, and every glyph at its size. The
   suite stands with the shell (`@umriss-ui/demo/checks/contentFits`). */

import { checkContentFits } from "@umriss-ui/demo/checks/contentFits";
import { EXAMPLE_ADDRESSES } from "./pages";
import { open } from "./navigation";

checkContentFits({ open, examples: EXAMPLE_ADDRESSES });
