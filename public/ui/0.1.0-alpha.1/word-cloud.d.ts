import { type ChartData, UiChart } from "./charts.js";
import { type Cloud, type CloudWord } from "./cloud.js";
import { type Schema } from "./contracts.js";
export interface CloudData extends ChartData {
    words: CloudWord[]; /** What the weights count, such as "times in the text". */
    unit?: string;
}
/** The data of a word cloud, for programs that write it. That no word is there twice, and the number of groups, only the element checks. */
export declare const wordCloudSchema: Schema;
export declare class UiWordCloud extends UiChart<CloudData> {
    #private;
    static readonly observedAttributes: string[];
    constructor();
    /** Several attributes changed together are one change. */
    attributeChangedCallback(): void;
    /** What was calculated last: places, sizes, and the words without room. */
    get cloud(): Cloud | undefined;
    protected check({ words, unit }: CloudData): void;
    protected draw({ title, words }: CloudData, width: number): Node;
    protected rows({ words, unit }: CloudData): {
        head: string[];
        rows: string[][];
        right: boolean[];
    };
    /** How many steps there are when the words appear one by one, or one group after the other. */
    steps(way: "word" | "group"): number;
    /** So many steps can be seen; all of them, if nothing is said. */
    get shown(): number;
    set shown(count: number);
    /** Draws now if it was not drawn yet, for example because the place was hidden. */
    ready(): void;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-word-cloud": UiWordCloud;
    }
}
