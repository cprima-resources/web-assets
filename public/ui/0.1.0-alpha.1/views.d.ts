import { type Catalog, type Dictionary, type Graph, type History, type Trace, type Code, type Comparison } from "./contracts.js";
import "./filter.js";
import { View } from "./view.js";
export declare const counted: (values: string[]) => [string, number][];
export declare class UiDictionary extends View<"dictionary"> {
    protected readonly contract = "dictionary";
    /** Definitions with sources are a dictionary, too. */
    protected accept(data: unknown): Dictionary;
    protected draw({ title, terms }: Dictionary): void;
}
/** The packages a package needs, directly or through others, as a graph. What is not in the catalog stands there, too, and is called so. */
export declare function graphOf(catalog: Catalog, id: string): Graph;
export declare class UiCatalog extends View<"catalog"> {
    #private;
    protected readonly contract = "catalog";
    /** Shows one package; nothing shows the list again. */
    show(id?: string): void;
    protected draw(catalog: Catalog): void;
}
export declare class UiGraph extends View<"graph"> {
    protected readonly contract = "graph";
    protected draw({ title, nodes, edges }: Graph): void;
}
/** Ways that come back to where they began; each as the list of what lies on it. */
export declare function cycles(ids: string[], edges: {
    from: string;
    to: string;
}[]): string[][];
export declare class UiTracker extends View<"timeline"> {
    protected readonly contract = "timeline";
    protected draw(history: History): void;
}
export declare class UiCodeExplorer extends View<"code"> {
    protected readonly contract = "code";
    protected draw({ title, files }: Code): void;
}
export declare class UiComparison extends View<"comparison"> {
    protected readonly contract = "comparison";
    protected draw({ title, before, after, files }: Comparison): void;
}
export declare class UiTrace extends View<"trace"> {
    protected readonly contract = "trace";
    protected draw({ title, summary, lines, steps }: Trace): void;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-dictionary": UiDictionary;
        "ui-catalog": UiCatalog;
        "ui-graph": UiGraph;
        "ui-tracker": UiTracker;
        "ui-code-explorer": UiCodeExplorer;
        "ui-comparison": UiComparison;
        "ui-trace": UiTrace;
    }
}
