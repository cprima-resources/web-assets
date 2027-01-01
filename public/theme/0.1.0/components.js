/* Loads the components a page uses, and their icons, from here:
 *   <script type="module" src=".../theme/0.1.0/components.js"></script>
 * With data-fa-kit-code="..." on <html> the icons come from that kit instead, which Pro icons need. */
import { setBasePath, setIconPath } from "../../webawesome/3.16.0/utilities/base-path.js";

setBasePath(new URL("../../webawesome/3.16.0", import.meta.url).href);
if (!document.querySelector("[data-fa-kit-code]")) {
  setIconPath(new URL("../../fontawesome/7.3.1/svgs", import.meta.url).href);
}
await import("../../webawesome/3.16.0/webawesome.loader.js");
