// <ui-annotated> shows a picture with marks that are data, not pixels: the picture itself stays as it is.
//   annotated.show({ src: "picture.png", alt: "...", width: 960, height: 600, annotations });
//
// Two layers lie on the picture, as on a telestrator. The mask layer is below: it dims everything, and holes are cut into
// it. The drawing layer is above: rectangles and highlights. Holes never touch the drawing. Each kind can be switched off.
//
// Dimming hides nothing: the pixels below are still there for everyone. It is not a way to protect private data.
import { define, element } from "./util.js";

export interface Box { x: number; y: number; width: number; height: number }
export type Shape = "rounded-rectangle" | "ellipse";
export type Side = "top" | "bottom" | "left" | "right";
export type Role = "brand" | "accent" | "success" | "warning" | "danger";
export interface Target { elementId: string }
export type Annotation =
  | { kind: "dim"; strength?: number; holes?: { shape?: Shape; box: Box; target?: Target }[] }
  | { kind: "rectangle" | "highlight"; shape?: Shape; box: Box; label?: string; labelAt?: Side; role?: Role; target?: Target };
export interface Annotated { src: string; alt: string; width: number; height: number; annotations: Annotation[] }

const KINDS = { dim: "Dimming", highlight: "Highlights", rectangle: "Rectangles" } as const;
const SVG = "http://www.w3.org/2000/svg";
let number = 0;

/** What is wrong with a list of annotations for a picture of this size, beyond its form; or nothing. */
export function misplaced(annotations: Annotation[], width: number, height: number): string | undefined {
  if (annotations.filter((mark) => mark.kind === "dim").length > 1) return "there is more than one dimming";
  for (const mark of annotations) {
    if (!Object.hasOwn(KINDS, mark.kind)) return `"${String(mark.kind).slice(0, 40)}" is not a kind of annotation`;
    for (const { x, y, width: wide, height: high } of mark.kind === "dim" ? (mark.holes ?? []).map((hole) => hole.box) : [mark.box]) {
      if (!(x >= 0 && y >= 0 && wide > 0 && high > 0 && x + wide <= width && y + high <= height)) return "an annotation lies outside the picture";
    }
  }
  return undefined;
}

function draw(name: string, attributes: Record<string, string | number>, ...content: (Node | string)[]): SVGElement {
  const made = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) made.setAttribute(key, String(value));
  made.append(...content);
  return made;
}

const shape = (kind: Shape | undefined, { x, y, width, height }: Box, more: Record<string, string | number>): SVGElement => kind === "ellipse"
  ? draw("ellipse", { cx: x + width / 2, cy: y + height / 2, rx: width / 2, ry: height / 2, ...more })
  : draw("rect", { x, y, width, height, rx: Math.min(8, width / 4, height / 4), ...more });

export class UiAnnotated extends HTMLElement {
  show({ src, alt, width, height, annotations }: Annotated): void {
    const problem = misplaced(annotations, width, height);
    if (problem) throw new Error(problem);
    const mask = draw("g", { "data-layer": "mask" });
    const drawing = draw("g", { "data-layer": "drawing" });
    for (const mark of annotations) {
      if (mark.kind === "dim") {
        const id = `ui-annotated-${++number}`;
        mask.append(
          draw("mask", { id, maskUnits: "userSpaceOnUse", x: 0, y: 0, width, height }, draw("rect", { width, height, fill: "#ffffff" }),
            ...(mark.holes ?? []).map((hole) => shape(hole.shape, hole.box, { fill: "#000000" }))),
          draw("rect", { "data-kind": "dim", width, height, fill: "#000000", "fill-opacity": mark.strength ?? 0.7, mask: `url(#${id})` }));
        continue;
      }
      const group = draw("g", { "data-kind": mark.kind, "data-role": mark.role ?? "brand" }, shape(mark.shape, mark.box, { class: "ui-mark" }));
      if (mark.label) {
        // On the side the author chose, where it covers nothing that matters; otherwise above. Never beyond the edge.
        const size = Math.max(16, height / 32);
        const wide = mark.label.length * size * 0.62 + size;
        const high = size * 1.5;
        const gap = 8;
        const side = mark.labelAt ?? "top";
        const inside = (at: number, most: number): number => Math.max(5, Math.min(at, most - 5));
        const x = inside(side === "left" ? mark.box.x - wide - gap : side === "right" ? mark.box.x + mark.box.width + gap : mark.box.x, width - wide);
        const y = inside(side === "bottom" ? mark.box.y + mark.box.height + gap : side === "top" ? mark.box.y - high - gap : mark.box.y, height - high);
        // Two edges, a light and a dark one: one of them differs from whatever is in the picture.
        group.append(draw("rect", { class: "ui-mark-edge", x: x - 4, y: y - 4, width: wide + 8, height: high + 8, rx: 7 }),
          draw("rect", { class: "ui-mark-label", x, y, width: wide, height: high, rx: 4 }),
          draw("text", { x: x + wide / 2, y: y + size * 1.08, "text-anchor": "middle", "font-size": size }, mark.label));
      }
      drawing.append(group);
    }
    const picture = element("div", { class: "ui-annotated-picture" }, element("img", { src, alt, width: String(width), height: String(height) }),
      draw("svg", { viewBox: `0 0 ${width} ${height}`, "aria-hidden": "true" }, mask, drawing));
    const present = (Object.keys(KINDS) as (keyof typeof KINDS)[]).filter((kind) => annotations.some((mark) => mark.kind === kind));
    const switches = element("fieldset", { class: "ui-annotated-switches" }, element("legend", {}, "Marks"), ...present.map((kind) => {
      const box = element("input", { type: "checkbox", checked: "", value: kind });
      box.addEventListener("change", () => {
        for (const part of picture.querySelectorAll<SVGElement>(`[data-kind="${kind}"]`)) part.toggleAttribute("hidden", !box.checked);
      });
      return element("label", {}, box, ` ${KINDS[kind]}`);
    }));
    // The same for people who do not see the picture.
    const labels = annotations.flatMap((mark) => (mark.kind !== "dim" && mark.label ? [element("li", {}, mark.label)] : []));
    this.replaceChildren(picture, ...(present.length ? [switches] : []),
      ...(labels.length ? [element("ul", { class: "ui-annotated-labels", "aria-label": "Labels in the picture" }, ...labels)] : []));
  }
}

define("ui-annotated", UiAnnotated);
declare global { interface HTMLElementTagNameMap { "ui-annotated": UiAnnotated } }
