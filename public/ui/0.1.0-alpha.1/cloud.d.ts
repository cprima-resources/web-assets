export interface CloudWord {
    text: string;
    weight: number;
    group?: string;
    link?: string;
}
export interface CloudBox {
    width: number;
    height: number;
}
/** The dots a word covers, in cells of 2 x 2 pixels; bit n of a row is cell n. x and y: where its writing begins, in pixels from the upper left corner. */
export interface Ink {
    columns: number;
    rows: number;
    stride: number;
    bits: Uint32Array;
    x: number;
    y: number;
}
export type Draw = (text: string, size: number) => Ink;
/** x and y: where the writing begins, on the base line; the box around the ink is left, top, width and height. "rank" counts from the heaviest word, 0. */
export interface PlacedWord extends CloudWord {
    rank: number;
    size: number;
    upright: boolean;
    x: number;
    y: number;
    left: number;
    top: number;
    width: number;
    height: number;
}
export interface Cloud {
    placed: PlacedWord[];
    /** Words for which there was no room. */ left: CloudWord[];
    /** How many lighter words were not tried, because "words" says how many there may be. */ rest: number;
    /** Words that would be too small to read and stand in the least size. */ raised: number;
    /** Which part of the used area the ink covers, 0 to 1. */ filled: number;
}
export interface CloudOptions {
    /** Size = weight to this power: 1 in proportion, 0.5 the square root, 0 all equal. */ power?: number;
    /** The share of words that are written upwards, 0 to 1. */ vertical?: number;
    seed?: number;
    /** So many words at most. */ words?: number;
    /** The smallest and the largest size of a letter, in pixels. */ least?: number;
    most?: number;
    /** Pixels between two words. */ spacing?: number;
    shape?: "rectangle" | "ellipse";
}
export declare const CELL = 2;
/** Heaviest first; equal weights in the order of the alphabet, by the numbers of the signs, so that no language setting matters. */
export declare const ranked: (words: CloudWord[]) => CloudWord[];
/** Numbers from 0 to 1 that look like chance and are the same for the same seed (mulberry32). */
export declare function chance(seed: number): () => number;
/** The same word written upwards. */
export declare function turned(ink: Ink): Ink;
/**
 * Every word, the heaviest first, goes to the free place nearest to the middle; where it does not fit in its direction, the other
 * one is tried. The largest scale at which all words find a place is taken. No word becomes smaller than "least".
 */
export declare function cloudOf(words: CloudWord[], box: CloudBox, draw: Draw, options?: CloudOptions): Cloud;
/** Words that say little by themselves. Written for this purpose, and short on purpose: add your own with "leaveOut". */
export declare const SMALL_WORDS: Record<"en" | "de", readonly string[]>;
/**
 * Counts the words of a text. Capital and small letters count together, and the most frequent way of writing is shown.
 * Different forms of a word (house, houses) stay apart. Numbers and single letters are not counted.
 */
export declare function countWords(text: string, { language, leaveOut, most, least }?: {
    language?: "en" | "de";
    leaveOut?: string[];
    most?: number;
    least?: number;
}): CloudWord[];
