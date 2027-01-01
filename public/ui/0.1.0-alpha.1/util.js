// Small helpers of the other files.
const SIGNS = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
export const escape = (text) => text.replace(/[&<>"]/g, (sign) => SIGNS[sign]);
export const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const words = (query) => query.toLowerCase().split(/\s+/).filter(Boolean);
/** True when every word of the query occurs in the text. */
export const fits = (text, query) => {
    const all = text.toLowerCase();
    return words(query).every((word) => all.includes(word));
};
export function element(name, attributes = {}, ...content) {
    const made = document.createElement(name);
    for (const [key, value] of Object.entries(attributes))
        made.setAttribute(key, value);
    made.append(...content);
    return made;
}
/** An icon of the icon font; it has no meaning of its own for screen readers. */
export const icon = (name) => element("i", { class: `fa-solid fa-${name}`, "aria-hidden": "true" });
export function define(name, type) {
    if (!customElements.get(name))
        customElements.define(name, type);
}
export const region = (name, root = document) => root.querySelector(`[data-region="${name}"]`);
