// Small helpers of the other files.
const SIGNS: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };

export const escape = (text: string): string => text.replace(/[&<>"]/g, (sign) => SIGNS[sign]!);

export const slug = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const words = (query: string): string[] => query.toLowerCase().split(/\s+/).filter(Boolean);

/** True when every word of the query occurs in the text. */
export const fits = (text: string, query: string): boolean => {
  const all = text.toLowerCase();
  return words(query).every((word) => all.includes(word));
};

export function element<K extends keyof HTMLElementTagNameMap>(
  name: K, attributes: Record<string, string> = {}, ...content: (Node | string)[]): HTMLElementTagNameMap[K] {
  const made = document.createElement(name);
  for (const [key, value] of Object.entries(attributes)) made.setAttribute(key, value);
  made.append(...content);
  return made;
}

/** An icon of the icon font; it has no meaning of its own for screen readers. */
export const icon = (name: string): HTMLElement => element("i", { class: `fa-solid fa-${name}`, "aria-hidden": "true" });

export function define(name: string, type: CustomElementConstructor): void {
  if (!customElements.get(name)) customElements.define(name, type);
}

export const region = (name: string, root: ParentNode = document): HTMLElement | null =>
  root.querySelector<HTMLElement>(`[data-region="${name}"]`);
