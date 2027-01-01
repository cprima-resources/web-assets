import { type Definitions, type Dictionary, type Quoted } from "./contracts.js";
import { View } from "./view.js";
/** 2024-01-18 is 18 January 2024, 2022-03 is March 2022. */
export declare function dayInWords(day: string): string;
/** Who said it, where, and when. */
export declare const sourceInWords: (source: Quoted) => string;
/** The same terms for <ui-dictionary>. */
export declare const dictionaryOf: ({ title, terms }: Definitions) => Dictionary;
/** Every source once, in the order of its first use. */
export declare function sourcesOf({ terms, comparisons }: Definitions): Quoted[];
export declare class UiDefinition extends View<"definitions"> {
    #private;
    protected readonly contract = "definitions";
    protected draw(data: Definitions): void;
    /** Says what is wrong instead of making the text smaller or cutting it off. */
    refuse(): void;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-definition": UiDefinition;
    }
}
