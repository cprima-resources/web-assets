export interface Place {
    x: number;
    y: number;
    width: number;
    height: number;
}
export type Point = [x: number, y: number];
export type Outline = "box" | "circle" | "diamond";
/** One thing in the picture. "holder" is something that others lie in: a pool, a lane, a group. */
export interface Part {
    id: string;
    name: string;
    type: string;
    place: Place;
    outline: Outline;
    draw: (Element | string)[];
    about: string[];
    holder?: boolean;
}
export interface Way {
    id: string;
    name: string;
    type: string;
    points: Point[];
    from?: string | undefined;
    to?: string | undefined;
    draw: Element[];
    flow: boolean;
    label?: Place | undefined;
}
export interface Scene {
    title: string;
    parts: Part[];
    ways: Way[];
}
/** The XML of a file, or an error that says why not. A file with a DOCTYPE could load or multiply things, so it is refused. */
export declare function readXml(text: string, root: string, family: string): Element;
export declare const inside: (parent: Element, ...names: string[]) => Element[];
export declare const below: (parent: Element, ...names: string[]) => Element[];
export declare const words: (parent: Element, name: string) => string;
/** "def:Task_1" and "#Task_1" both mean Task_1. */
export declare const bare: (reference: string | null) => string;
export declare function placeOf(shape: Element): Place | undefined;
export declare const labelOf: (shape: Element) => Place | undefined;
export declare const pointsOf: (edge: Element) => Point[];
/** Words in lines. What does not fit ends with "…"; the whole name stands in the words about the part. */
export declare function inLines(text: string, width: number, most: number): string[];
export declare function label(text: string, { x, y, width, height }: Place, { align, from }?: {
    align?: "middle" | "start";
    from?: "middle" | "top";
}): SVGTextElement;
export declare function line(points: Point[], kind: string): SVGElement;
/** An arrow at the end of a line; "open" has two strokes, "full" is an area. */
export declare function arrow(points: Point[], kind: "open" | "full"): SVGElement[];
/** How far a point is from the edge of a shape. */
export declare function beside([px, py]: Point, { place: { x, y, width, height }, outline }: Pick<Part, "place" | "outline">): number;
export declare class Picture {
    #private;
    readonly element: HTMLElement;
    readonly order: string[];
    /** Lines whose ends do not touch the part that the file names. */
    readonly missed: string[];
    constructor(scene: Scene, open?: (id: string) => void);
    choose(id: string): void;
    /** For slides: the first "count" parts of the flow have been walked through; 0 shows everything as usual. */
    walkTo(count: number): void;
    /** The scale: 1 is the size of the file. */
    zoom(scale: number): void;
    /** As a whole when it can be read then; otherwise in the size of the file, to be moved. On a slide always as a whole. */
    begin(whole?: boolean): void;
}
