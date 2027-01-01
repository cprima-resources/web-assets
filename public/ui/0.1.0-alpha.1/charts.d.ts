export interface ChartData {
    title: string;
    summary: string;
    source?: string;
}
type Row = Record<string, unknown>;
export declare class DataError extends Error {
}
export declare const must: (fine: unknown, what: string) => void;
export declare const isText: (value: unknown) => value is string;
export declare const list: (value: unknown, name: string, most: number) => Row[];
export declare const number: (value: unknown, where: string) => number | null;
export declare const said: (value: number | null, unit?: string) => string;
export declare function svg<K extends keyof SVGElementTagNameMap>(name: K, attributes?: Record<string, string | number>, ...content: (Node | string)[]): SVGElementTagNameMap[K];
/** A table with a heading for every row and column. */
export declare function table(caption: string, head: string[], rows: string[][], right?: boolean[]): HTMLElement;
/** What all charts have in common: loading, the message for wrong data, title, summary, table, source and drawing again. */
export declare abstract class UiChart<Data extends ChartData> extends HTMLElement {
    #private;
    /** Throws a DataError when something does not fit. */
    protected abstract check(data: Data): void;
    protected abstract draw(data: Data, width: number): Node;
    /** The same data as a table; nothing when the chart is one. */
    protected abstract rows(data: Data): {
        head: string[];
        rows: string[][];
        right?: boolean[];
    } | undefined;
    protected readonly hint: string;
    /** Makes data out of the text of a file; JSON, if nothing else is said. */
    protected read(text: string, src: string): Data;
    /** The data as it is checked and drawn; for elements that know more than one form of it. */
    protected prepare(data: Data): Data;
    get data(): Data | undefined;
    set data(data: Data);
    connectedCallback(): void;
    disconnectedCallback(): void;
    /** Draws once more, when something else than the data or the width has changed. */
    protected again(): void;
    /** Makes parts readable one by one: arrow keys, pointing and touching say their words below the picture. */
    protected speak(parts: SVGElement[], words: string[]): void;
}
export declare const text: (x: number, y: number, words: string, attributes?: Record<string, string | number>) => SVGTextElement;
/** About how wide words are in the typeface of controls, at 16 pixels. */
export declare const wide: (words: string) => number;
export interface BarsData extends ChartData {
    unit?: string;
    series: {
        id: string;
        label: string;
    }[];
    rows: {
        label: string;
        values: Record<string, number | null>;
    }[];
}
export declare class UiBars extends UiChart<BarsData> {
    #private;
    protected readonly hint = "Point at a bar, touch it, or use the arrow keys.";
    protected check({ series, rows }: BarsData): void;
    protected draw({ series, rows, unit }: BarsData, width: number): Node;
    protected rows({ series, rows, unit }: BarsData): {
        head: string[];
        rows: string[][];
        right: boolean[];
    };
}
export interface ScoreData extends ChartData {
    scores: {
        value: number | string | null;
        label: string;
        unit?: string;
        note?: string;
    }[];
}
export declare class UiScores extends UiChart<ScoreData> {
    #private;
    protected check({ scores }: ScoreData): void;
    protected draw({ scores }: ScoreData): Node;
    protected rows({ scores }: ScoreData): {
        head: string[];
        rows: string[][];
        right: boolean[];
    };
}
export interface RankData extends ChartData {
    by: string;
    columns: {
        id: string;
        label: string;
        unit?: string;
    }[];
    rows: {
        label: string;
        values: Record<string, number | string | null>;
    }[];
}
export declare class UiRank extends UiChart<RankData> {
    protected check({ by, columns, rows }: RankData): void;
    protected draw({ title, by, columns, rows }: RankData): Node;
    protected rows(): undefined;
}
export interface ProcessData extends ChartData {
    steps: {
        id: string;
        label: string;
        note?: string;
    }[];
    arrows?: {
        from: string;
        to: string;
        label?: string;
    }[];
}
/** Steps in a row, each leading to the next. An arrow to an earlier step, or over a step, runs beside them. */
export declare class UiProcess extends UiChart<ProcessData> {
    #private;
    protected readonly hint = "Point at a step, touch it, or use the arrow keys.";
    protected check({ steps: all, arrows }: ProcessData): void;
    protected draw(data: ProcessData, width: number): Node;
    protected rows(data: ProcessData): {
        head: string[];
        rows: string[][];
    };
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-bars": UiBars;
        "ui-scores": UiScores;
        "ui-rank": UiRank;
        "ui-process": UiProcess;
    }
}
export {};
