export type Read = {
    state: "idle";
}
/** Without "all" nobody knows how much is left, and no percentage is shown. */
 | {
    state: "reading";
    what: string;
    done: number;
    all?: number;
    cancel?: boolean;
}
/** Some of it could not be read. That is a result and not a failure. */
 | {
    state: "partly";
    what: string;
    done: number;
    all: number;
    why: string;
} | {
    state: "done";
    text: string;
} | {
    state: "cancelled";
    what: string;
    done: number;
} | {
    state: "failed";
    why: string;
    retry?: boolean;
};
export interface PanelMessage {
    id: string;
    kind?: "note" | "warning" | "error";
    title: string;
    text: string;
}
export declare const readText: (read: Read) => string;
export declare class StudioPanel extends HTMLElement {
    #private;
    connectedCallback(): void;
    get summary(): string;
    set summary(text: string);
    get status(): string;
    set status(text: string);
    get read(): Read;
    set read(read: Read);
    get messages(): PanelMessage[];
    set messages(messages: PanelMessage[]);
}
declare global {
    interface HTMLElementTagNameMap {
        "studio-panel": StudioPanel;
    }
}
