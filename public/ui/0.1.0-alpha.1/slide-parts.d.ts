export interface SlidePart extends HTMLElement {
    /** Draws if that has not happened yet. */
    ready(): void;
    steps(way: string): number;
    shown: number;
}
interface SlideDeck {
    on(event: string, call: (event: {
        fragments?: HTMLElement[];
        fragment?: HTMLElement;
    }) => void): void;
    isPrintView(): boolean;
    getCurrentSlide(): HTMLElement | undefined;
    getRevealElement(): HTMLElement;
    syncFragments(slide: HTMLElement): unknown;
    getIndices(): {
        h: number;
        v: number;
        f?: number;
    };
}
/** The elements that are connected. */
export declare const PARTS = "ui-word-cloud, ui-two-pictures, ui-marked-picture, ui-process-diagram";
export declare const slideParts: (names?: string) => {
    id: string;
    init(deck: SlideDeck): void;
};
export {};
