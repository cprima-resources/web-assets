import type { Records } from "./contracts.js";
import "./filter.js";
type Form = "tree" | "list" | "table";
export interface EditorAction {
    id: string;
    label: string;
    icon?: keyof typeof DRAWN;
}
export interface EditorActions {
    row?: EditorAction[];
    title?: EditorAction[];
    more?: EditorAction[];
}
export interface EditorEmpty {
    text: string;
    action?: EditorAction;
    links?: EditorAction[];
}
export interface EditorState {
    filter: string;
    selected?: string;
    closed: string[];
    scroll: number;
    share: number;
    sort?: {
        field: string;
        down: boolean;
    };
}
declare const DRAWN: {
    open: string;
    copy: string;
    hide: string;
    again: string;
    fold: string;
    more: string;
    clear: string;
};
export declare class EditorRecords extends HTMLElement {
    #private;
    actions: EditorActions;
    empty: EditorEmpty;
    get form(): Form;
    connectedCallback(): void;
    disconnectedCallback(): void;
    /** One quiet line while the data is being read. */
    wait(text: string): void;
    /** What went wrong, and a way to try again. */
    fail(text: string): void;
    get data(): Records | undefined;
    set data(data: unknown);
    get state(): EditorState;
    set state(state: Partial<EditorState> | null | undefined);
}
declare global {
    interface HTMLElementTagNameMap {
        "editor-records": EditorRecords;
    }
}
export {};
