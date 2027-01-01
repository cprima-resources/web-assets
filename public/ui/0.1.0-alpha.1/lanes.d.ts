import type { Commit } from "./contracts.js";
/** same: down in one branch. fork: back to the branch it came from. merge: to a branch that was taken in. cut: the parent is not in the file. */
export type LineKind = "same" | "fork" | "merge" | "cut";
export interface Line {
    child: string;
    parent: string;
    kind: LineKind;
    lane: number;
    points: [lane: number, row: number][];
}
export interface Lanes {
    width: number;
    dots: number[];
    lines: Line[];
}
export declare function lanesOf(commits: readonly Commit[]): Lanes;
/** The line as the "d" of an SVG path. A change of the lane is a bend between two rows. */
export declare function pathOf({ points }: Line, x: (lane: number) => number, y: (row: number) => number): string;
/** The commit itself and everything it builds on, as far as the file goes. */
export declare function ancestryOf(commits: readonly Commit[], id: string): Set<string>;
