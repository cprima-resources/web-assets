import { type FieldSpec } from "../../packages/filter/0.1.1-alpha.1/index.js";
import { type DataRecord, type RecordField, type Records } from "./contracts.js";
import { View } from "./view.js";
/** The vocabulary of the package, made from the description of the fields. */
export declare function specOf(fields: RecordField[]): FieldSpec<DataRecord>;
/** What stands under this name in the address, and a way to change it without a new step in the history of the browser. */
export declare const addressed: (name: string) => string | null;
export declare function keepInAddress(name: string, text: string): void;
export declare class UiFilterBox extends View<"records"> {
    #private;
    protected readonly contract = "records";
    /** The records that the last right expression leaves. */
    get records(): DataRecord[];
    get error(): string;
    get value(): string;
    set value(text: string);
    focus(): void;
    connectedCallback(): void;
    disconnectedCallback(): void;
    protected draw({ title, fields, records, examples }: Records): void;
}
/** The records of the box it names, one line each; the columns are the fields. */
export declare class UiFilterTable extends HTMLElement {
    #private;
    connectedCallback(): void;
    disconnectedCallback(): void;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-filter-box": UiFilterBox;
        "ui-filter-table": UiFilterTable;
    }
}
