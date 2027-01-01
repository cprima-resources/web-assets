export declare class PuzzleError extends Error {
}
export interface Entry {
    answer: string;
    clue: string;
    row: number;
    col: number;
    direction: "across" | "down";
}
export interface Cell {
    letter: string;
    number?: number;
    across?: number;
    down?: number;
}
export interface Crossword {
    rows: number;
    cols: number;
    cells: Map<string, Cell>;
    entries: (Entry & {
        number: number;
    })[];
}
/** Puts the words into a grid and numbers them. Throws when crossing words disagree, or letters stand together that are no word. */
export declare function crossword(entries: Entry[]): Crossword;
/** Up to "most" solutions of a sudoku, given as 81 signs, line after line; a dot is an empty cell. */
export declare function sudoku(puzzle: string, most?: number): string[];
export type Place = {
    row: number;
    col: number;
}[];
/** Every place where the word stands in the letters: across, down or slanting, forwards or backwards. */
export declare function places(grid: string[], word: string): Place[];
/** The place of every word. Throws when a word is missing or stands there more than once. */
export declare function wordSearch(grid: string[], words: string[]): Map<string, Place>;
