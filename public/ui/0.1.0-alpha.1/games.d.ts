import { type ChartData, UiChart } from "./charts.js";
import { type Assessment } from "./contracts.js";
import { type Entry } from "./puzzles.js";
import { type GiftFile } from "./questions.js";
/** A game is drawn once, so that nothing that was filled in is lost when the window changes. */
declare abstract class Game<Data extends ChartData> extends UiChart<Data> {
    #private;
    protected abstract build(data: Data): HTMLElement;
    protected draw(data: Data): Node;
    protected rows(): undefined;
}
export interface CrosswordData extends ChartData {
    words: Entry[];
}
export declare class UiCrossword extends Game<CrosswordData> {
    protected check({ words }: CrosswordData): void;
    protected build({ title, words }: CrosswordData): HTMLElement;
}
export interface SudokuData extends ChartData {
    puzzle: string;
}
export declare class UiSudoku extends Game<SudokuData> {
    protected check({ puzzle }: SudokuData): void;
    protected build({ title, puzzle }: SudokuData): HTMLElement;
}
export interface WordSearchData extends ChartData {
    letters: string[];
    words: string[];
}
export declare class UiWordSearch extends Game<WordSearchData> {
    protected check({ letters, words }: WordSearchData): void;
    protected build({ title, letters, words }: WordSearchData): HTMLElement;
}
interface Figure {
    shape: "circle" | "square" | "triangle";
    mood?: "glad" | "flat" | "sad" | "surprised";
    says?: string;
}
export interface ComicData extends ChartData {
    frames: {
        alt: string;
        caption?: string;
        figures: Figure[];
    }[];
}
export declare class UiComic extends UiChart<ComicData> {
    protected check({ frames }: ComicData): void;
    protected draw({ frames }: ComicData): Node;
    protected rows(): undefined;
}
/** assessment/1. Choices are judged; an answer in own words is compared by the reader, and its points are never given by the page. */
type Practice = ChartData & {
    file: GiftFile;
};
export declare class UiQuiz extends Game<(Assessment & ChartData) | Practice> {
    #private;
    protected read(text: string, src: string): Assessment | Practice;
    protected prepare(data: Assessment | Practice): Assessment | Practice;
    protected check(data: Assessment | Practice): void;
    protected build(data: (Assessment & ChartData) | Practice): HTMLElement;
}
export interface HoroscopeData extends ChartData {
    lang?: string;
    entries: {
        sign: string;
        from: string;
        to: string;
        text: string;
    }[];
}
export declare class UiHoroscope extends UiChart<HoroscopeData> {
    protected check({ entries }: HoroscopeData): void;
    protected draw({ entries, lang }: HoroscopeData): Node;
    protected rows(): undefined;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-crossword": UiCrossword;
        "ui-sudoku": UiSudoku;
        "ui-word-search": UiWordSearch;
        "ui-comic": UiComic;
        "ui-quiz": UiQuiz;
        "ui-horoscope": UiHoroscope;
    }
}
export {};
