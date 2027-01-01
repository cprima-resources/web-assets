import type { Symbols } from "./contracts.js";
import "./code.js";
import { View } from "./view.js";
export declare class UiSymbols extends View<"symbols"> {
    #private;
    protected readonly contract = "symbols";
    /** How the address of an entry is written. */
    link: (id: string) => string;
    /** Shows one entry; without a name the overview. */
    show(id?: string): void;
    protected draw(data: Symbols): void;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-symbols": UiSymbols;
    }
}
