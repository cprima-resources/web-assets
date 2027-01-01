// <ui-breadcrumbs label="You are here"> shows the way to this page; the last entry is the page itself.
//   breadcrumbs.items = [{ title: "Forms", href: "#/forms" }, { title: "Input" }];
import { define, element } from "./util.js";
export class UiBreadcrumbs extends HTMLElement {
    #items = [];
    get items() { return this.#items; }
    set items(items) {
        this.#items = items;
        this.replaceChildren(element("nav", { "aria-label": this.getAttribute("label") ?? "You are here" }, element("ol", {}, ...items.map(({ title, href }, at) => element("li", {}, href && at < items.length - 1 ? element("a", { href }, title)
            : element("span", at === items.length - 1 ? { "aria-current": "page" } : {}, title))))));
    }
}
define("ui-breadcrumbs", UiBreadcrumbs);
