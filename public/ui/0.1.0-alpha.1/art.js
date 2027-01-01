// <ui-art kind="engraving" seed="lead" ratio="3/2" alt="A sun over hills"></ui-art> draws a picture from a seed: the
// same seed always gives the same picture. It takes its colours from the theme. Without alt it counts as decoration.
import { define } from "./util.js";
const INK = "var(--theme-text)";
const PAPER = "var(--theme-ground)";
const ACCENT = "var(--theme-accent)";
/** "count" numbers from 0 to 1, always the same for the same seed. */
export function chances(seed, count) {
    let state = [...seed].reduce((sum, letter) => (sum * 131 + letter.codePointAt(0)) % 2147483647, 7);
    return Array.from({ length: count }, () => {
        state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
        return Math.trunc(state / 65536) / 32768;
    });
}
/** Collects lines and areas; neighbours of the same style become one path, so that a picture stays small. */
class Sheet {
    #parts = [];
    add(path, { stroke, width = 0.3, fill, opacity }) {
        const style = `fill="${fill ?? "none"}"${stroke ? ` stroke="${stroke}" stroke-width="${width.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"` : ""}${opacity === undefined ? "" : ` fill-opacity="${opacity}"`}`;
        const last = this.#parts.at(-1);
        if (last?.style === style)
            last.path += path;
        else
            this.#parts.push({ style, path });
    }
    line(points, style, closed = false) {
        this.add(points.map(([x, y], at) => `${at ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`).join("") + (closed ? "Z" : ""), style);
    }
    disc(x, y, r, style) {
        this.add(`M${(x - r).toFixed(2)} ${y.toFixed(2)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(2 * r).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-2 * r).toFixed(2)} 0Z`, style);
    }
    toString() { return this.#parts.map(({ style, path }) => `<path ${style} d="${path}"/>`).join(""); }
}
const range = (count) => Array.from({ length: Math.max(0, count) }, (_, at) => at);
/** Strands that follow a slowly turning direction. */
const flow = (sheet, w, h, seed) => {
    const r = chances(seed, 12);
    const angle = (x, y) => Math.sin(x / (18 + 30 * r[0]) + 6 * r[1]) * 1.6
        + Math.cos(y / (14 + 22 * r[2]) + 6 * r[3]) * 1.4 + Math.sin((x + y) / (40 + 30 * r[4]));
    const step = 4.6;
    const columns = Math.trunc(w / step) + 1;
    const rows = Math.trunc(h / step) + 1;
    const jitter = chances(`${seed}-start`, columns * rows * 3);
    for (const i of range(columns))
        for (const j of range(rows)) {
            const k = (i * rows + j) * 3;
            let x = (i + jitter[k]) * step;
            let y = (j + jitter[k + 1]) * step;
            const points = [];
            for (let n = 0; n < 14 && x >= .5 && y >= .5 && x <= w - .5 && y <= h - .5; n++) {
                points.push([x, y]);
                const a = angle(x, y);
                x += 1.3 * Math.cos(a);
                y += 1.3 * Math.sin(a);
            }
            if (points.length > 2)
                sheet.line(points, { stroke: jitter[k + 2] > .93 ? ACCENT : INK, width: .27 + .75 * jitter[k + 2] ** 3 });
        }
};
/** Two quarter circles in every square, turned by chance. */
const tiles = (sheet, w, h, seed) => {
    const columns = Math.max(4, Math.trunc(w / 11));
    const size = w / columns;
    const rows = Math.ceil(h / size);
    const r = chances(seed, columns * rows * 2);
    for (const i of range(columns))
        for (const j of range(rows)) {
            const n = (i * rows + j) * 2;
            const [x, y, half] = [i * size, j * size, size / 2];
            if (r[n + 1] > .86)
                sheet.line([[x, y], [x + size, y], [x + size, y + size], [x, y + size]], { fill: INK, opacity: .15 }, true);
            const arc = (a, b, turn) => `M${a.map((v) => v.toFixed(2)).join(" ")}A${half.toFixed(2)} ${half.toFixed(2)} 0 0 ${turn} ${b.map((v) => v.toFixed(2)).join(" ")}`;
            const arcs = r[n] < .5
                ? [arc([x + half, y], [x, y + half], 1), arc([x + size, y + half], [x + half, y + size], 0)]
                : [arc([x + half, y], [x + size, y + half], 0), arc([x, y + half], [x + half, y + size], 1)];
            for (const one of arcs) {
                sheet.add(one, { stroke: r[n + 1] > .9 ? ACCENT : INK, width: size * .3 });
                sheet.add(one, { stroke: PAPER, width: size * .09 });
            }
        }
};
/** A sun, a ruled sky, and hills shaded with lines. */
const engraving = (sheet, w, h, seed) => {
    const r = chances(seed, 40);
    const [sx, sy, sr] = [w * (.18 + .64 * r[0]), h * (.22 + .12 * r[1]), h * .13];
    for (let y = 1; y < h * .75; y += 1.5) {
        for (let x = .5; x < w - .5; x += 6) {
            const end = Math.min(x + 6, w - .5);
            const distance = Math.hypot((x + end) / 2 - sx, y - sy);
            if (distance <= sr * 1.35)
                continue;
            const near = Math.max(0, 1 - distance / (w * .45));
            sheet.line([[x, y], [end + .2, y]], { stroke: INK, width: Math.round((.25 + .35 * (1 - near) * (1 - y / h)) * 20) / 20 });
        }
    }
    sheet.disc(sx, sy, sr, { stroke: ACCENT, width: 1.2 });
    for (const i of range(16)) {
        const a = i * Math.PI / 8;
        sheet.line([[sx + sr * 1.12 * Math.cos(a), sy + sr * 1.12 * Math.sin(a)], [sx + sr * 1.34 * Math.cos(a), sy + sr * 1.34 * Math.sin(a)]], { stroke: ACCENT, width: .8 });
    }
    for (const layer of range(3)) {
        const base = h * (.52 + .16 * layer);
        const n = 4 + layer * 6;
        const ridge = (x) => base - h * .14 * Math.sin(x / w * (5 + 4 * r[n]) + 6 * r[n + 1]) - h * .06 * Math.sin(x / w * (13 + 8 * r[n + 2]) + 6 * r[n + 3]);
        const at = (drop) => range(49).map((i) => [w * i / 48, Math.min(h - .4, ridge(w * i / 48) + drop)]);
        sheet.line([...at(0), [w, h], [0, h]], { fill: PAPER }, true);
        sheet.line(at(0), { stroke: INK, width: .7 });
        const gap = 2.3 - .45 * layer;
        for (let drop = gap; drop < h * .3; drop += gap)
            sheet.line(at(drop), { stroke: INK, width: Math.min(.9, .25 + .012 * drop * (layer + 1)) });
    }
};
/** Circles that come close and never overlap. */
const circles = (sheet, w, h, seed) => {
    const tries = 2400;
    const r = chances(seed, tries * 3);
    const placed = [];
    const largest = Math.min(w, h) * .2;
    for (const i of range(tries)) {
        const x = 1 + r[3 * i] * (w - 2);
        const y = 1 + r[3 * i + 1] * (h - 2);
        let room = Math.min(largest, x - .6, y - .6, w - x - .6, h - y - .6);
        for (const [cx, cy, cr] of placed) {
            room = Math.min(room, Math.hypot(cx - x, cy - y) - cr - .7);
            if (room < 1.3)
                break;
        }
        if (room < 1.3)
            continue;
        placed.push([x, y, room]);
        const kind = r[3 * i + 2];
        if (kind < .18)
            sheet.disc(x, y, room, { fill: INK });
        else if (kind < .36)
            sheet.disc(x, y, room, { fill: kind < .24 ? ACCENT : INK, opacity: kind < .24 ? 1 : .4 });
        else {
            sheet.disc(x, y, room, { stroke: INK, width: .35 + Math.min(room, 12) * .05 });
            for (let inner = room - 1.6; kind > .7 && inner > .8; inner -= 1.6)
                sheet.disc(x, y, inner, { stroke: INK, width: .3 });
        }
    }
};
/** Each branch splits in two, thinner and shorter. */
const trees = (sheet, w, h, seed) => {
    const count = Math.max(1, Math.trunc(w / (h * .75)));
    const r = chances(seed, count * 700);
    const rad = Math.PI / 180;
    let k = 0;
    for (const t of range(count)) {
        const pending = [[w * (t + .5) / count, h - 1.5, -90, h * (.22 + .07 * r[k]), 9]];
        for (let next = pending.pop(); next; next = pending.pop()) {
            const [x, y, angle, length, depth] = next;
            k = (k + 1) % (count * 700 - 4);
            const ex = x + length * Math.cos(angle * rad);
            const ey = y + length * Math.sin(angle * rad);
            sheet.line([[x, y], [ex, ey]], { stroke: INK, width: Math.max(.28, depth ** 3 * .0032) });
            if (depth > 1) {
                const spread = 17 + 24 * r[k + 1];
                const lean = (r[k + 2] - .5) * 18;
                pending.push([ex, ey, angle - spread + lean, length * (.68 + .14 * r[k + 3]), depth - 1], [ex, ey, angle + spread * .8 + lean, length * (.66 + .16 * r[k]), depth - 1]);
            }
            else if (r[k + 2] > .45)
                sheet.disc(ex, ey, .5 + r[k + 3], { fill: r[k + 2] > .85 ? ACCENT : INK });
        }
    }
    sheet.line([[.5, h - 1], [w - .5, h - 1]], { stroke: INK, width: .8 });
};
/** Lines of equal height over a few hills. */
const contours = (sheet, w, h, seed) => {
    const r = chances(seed, 40);
    const hills = range(9).map((i) => [r[4 * i] * w, r[4 * i + 1] * h, 12 + r[4 * i + 2] * Math.min(w, h) * .34, i < 6 ? 1 : -.8]);
    const height = (x, y) => hills.reduce((sum, [cx, cy, s, sign]) => sum + sign * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (s * s)), 0);
    const columns = Math.trunc(w / 2.6);
    const rows = Math.trunc(h / 2.6);
    const values = range(columns + 1).map((i) => range(rows + 1).map((j) => height(i * w / columns, j * h / rows)));
    for (const i of range(columns))
        for (const j of range(rows)) {
            const corners = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [a * w / columns, b * h / rows, values[a][b]]);
            const heights = corners.map((corner) => corner[2]);
            for (let level = Math.ceil(Math.min(...heights) / .13); level <= Math.floor(Math.max(...heights) / .13); level++) {
                const z = level * .13;
                const crossing = [];
                for (const e of range(4)) {
                    const [a, b] = [corners[e], corners[(e + 1) % 4]];
                    if (a[2] < z === b[2] < z)
                        continue;
                    const t = (z - a[2]) / (b[2] - a[2]);
                    crossing.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
                }
                if (crossing.length >= 2)
                    sheet.line(crossing.slice(0, 2), level % 4 ? { stroke: INK, width: .3 } : { stroke: ACCENT, width: .8 });
            }
        }
};
/** A sheet cut again and again, each piece filled differently. */
const pieces = (sheet, w, h, seed) => {
    const r = chances(seed, 4000);
    let k = 0;
    const pending = [[.4, .4, w - .8, h - .8, 0]];
    for (let next = pending.pop(); next; next = pending.pop()) {
        const [x, y, a, b, depth] = next;
        k = (k + 4) % 3990;
        if (depth < 6 && Math.max(a, b) > 18 && (depth < 3 || r[k] < .8)) {
            const cut = .3 + .4 * r[k + 1];
            if (a > b)
                pending.push([x, y, a * cut, b, depth + 1], [x + a * cut, y, a * (1 - cut), b, depth + 1]);
            else
                pending.push([x, y, a, b * cut, depth + 1], [x, y + b * cut, a, b * (1 - cut), depth + 1]);
            continue;
        }
        const kind = r[k + 2];
        const edge = [[x, y], [x + a, y], [x + a, y + b], [x, y + b]];
        if (kind < .22)
            sheet.line(edge, { fill: kind < .06 ? ACCENT : INK, opacity: kind < .1 ? 1 : .15 }, true);
        sheet.line(edge, { stroke: INK, width: .8 }, true);
        if (kind > .75) {
            for (let along = 1.8; along < a + b; along += 1.8) {
                sheet.line([[x + Math.min(along, a), y + Math.max(0, along - a)], [x + Math.max(0, along - b), y + Math.min(along, b)]], { stroke: INK, width: .3 });
            }
        }
        else if (kind > .58) {
            for (let row = y + 2.4; row < y + b - 1.5; row += 2.8)
                for (let column = x + 2.4; column < x + a - 1.5; column += 2.8)
                    sheet.disc(column, row, .55, { fill: INK });
        }
        else if (kind > .44) {
            for (let radius = Math.min(a, b) / 2 - 1.5; radius > 1; radius -= 2.2)
                sheet.disc(x + a / 2, y + b / 2, radius, { stroke: INK, width: .4 });
        }
    }
};
/** Dots set at the golden angle, growing outwards. */
const seeds = (sheet, w, h, seed) => {
    const r = chances(seed, 8);
    const [cx, cy] = [w * (.4 + .2 * r[0]), h * (.45 + .1 * r[1])];
    const reach = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy));
    const spacing = Math.max(2.1, reach / 42);
    const every = Math.trunc(9 + 12 * r[2]);
    for (let i = 1; i < Math.min(1900, (reach / spacing) ** 2); i++) {
        const distance = spacing * Math.sqrt(i);
        const angle = i * 137.508 * Math.PI / 180;
        const [x, y] = [cx + distance * Math.cos(angle), cy + distance * Math.sin(angle)];
        const radius = spacing * (.22 + .36 * distance / reach);
        if (x <= radius || y <= radius || x >= w - radius || y >= h - radius)
            continue;
        sheet.disc(x, y, radius, i % every ? { fill: INK } : { fill: ACCENT });
    }
};
const DRAW = { flow, tiles, engraving, circles, trees, contours, pieces, seeds };
/** The kinds, with a description in words. */
export const artKinds = {
    flow: "Flow field", tiles: "Quarter-circle tiles", engraving: "Sun and hills", circles: "Packed circles",
    trees: "Trees", contours: "Contour lines", pieces: "Cut sheet", seeds: "Seed head",
};
/** The picture as SVG text, "w" by "h" units; one unit is about a millimetre in print. */
export function drawArt(kind, seed, w = 150, h = 100) {
    if (!Object.hasOwn(DRAW, kind))
        throw new Error(`"${String(kind).slice(0, 40)}" is not a kind of picture. There are: ${Object.keys(DRAW).join(", ")}`);
    if (!(w >= 20 && h >= 20 && w <= 600 && h <= 600))
        throw new Error("a picture is 20 to 600 units wide and high");
    const sheet = new Sheet();
    DRAW[kind](sheet, w, h, seed);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" aria-hidden="true">${sheet}</svg>`;
}
export class UiArt extends HTMLElement {
    static observedAttributes = ["kind", "seed", "ratio", "alt"];
    connectedCallback() { this.#draw(); }
    attributeChangedCallback() { if (this.isConnected)
        this.#draw(); }
    #draw() {
        const [wide = 3, high = 2] = (this.getAttribute("ratio") ?? "3/2").split("/").map(Number);
        const alt = this.getAttribute("alt");
        try {
            // drawArt builds the text from numbers and its own constants only; the seed is never part of it.
            this.innerHTML = drawArt(this.getAttribute("kind"), this.getAttribute("seed") ?? "", 150, Math.round(150 * high / wide));
        }
        catch (error) {
            this.replaceChildren(`This picture cannot be drawn: ${error.message}.`);
            return;
        }
        if (alt) {
            this.setAttribute("role", "img");
            this.setAttribute("aria-label", alt);
        }
        else
            this.setAttribute("aria-hidden", "true");
    }
}
define("ui-art", UiArt);
