import { type Program, type Project } from "./contracts.js";
export * from "./editor-records.js";
declare const WAYS: {
    readonly rows: "Rows";
    readonly tree: "Tree";
    readonly source: "Source";
};
type Way = keyof typeof WAYS;
export declare class EditorView extends HTMLElement {
    #private;
    connectedCallback(): void;
    /** One quiet line instead of content, while the file is being read. */
    wait(text: string): void;
    /** The file could not be read. The reason stays until there is a program. */
    fail(text: string): void;
    get data(): Program | undefined;
    set data(data: unknown);
    get way(): Way;
    set way(way: Way);
    get selected(): string | undefined;
    set selected(id: string | undefined);
    get filter(): string;
    set filter(query: string);
}
export declare class EditorReport extends HTMLElement {
    #private;
    connectedCallback(): void;
    wait(text: string): void;
    fail(text: string): void;
    /** There is no project to report about. */
    nothing(text: string, asked?: {
        id: string;
        label: string;
    }): void;
    get data(): Project | undefined;
    set data(data: unknown);
}
declare global {
    interface HTMLElementTagNameMap {
        "editor-view": EditorView;
        "editor-report": EditorReport;
    }
}
