type Point = [number, number];
interface Style {
    stroke?: string;
    width?: number;
    fill?: string;
    opacity?: number;
}
/** "count" numbers from 0 to 1, always the same for the same seed. */
export declare function chances(seed: string, count: number): number[];
/** Collects lines and areas; neighbours of the same style become one path, so that a picture stays small. */
declare class Sheet {
    #private;
    add(path: string, { stroke, width, fill, opacity }: Style): void;
    line(points: Point[], style: Style, closed?: boolean): void;
    disc(x: number, y: number, r: number, style: Style): void;
    toString(): string;
}
type Draw = (sheet: Sheet, w: number, h: number, seed: string) => void;
declare const DRAW: {
    flow: Draw;
    tiles: Draw;
    engraving: Draw;
    circles: Draw;
    trees: Draw;
    contours: Draw;
    pieces: Draw;
    seeds: Draw;
};
export type ArtKind = keyof typeof DRAW;
/** The kinds, with a description in words. */
export declare const artKinds: Record<ArtKind, string>;
/** The picture as SVG text, "w" by "h" units; one unit is about a millimetre in print. */
export declare function drawArt(kind: ArtKind, seed: string, w?: number, h?: number): string;
export declare class UiArt extends HTMLElement {
    #private;
    static observedAttributes: string[];
    connectedCallback(): void;
    attributeChangedCallback(): void;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-art": UiArt;
    }
}
export {};
