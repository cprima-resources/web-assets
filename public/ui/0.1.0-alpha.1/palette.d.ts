export interface Command {
    title: string;
    group?: string;
    words?: string;
    href?: string;
    run?: () => void;
}
export declare class UiPalette extends HTMLElement {
    #private;
    commands: Command[];
    /** The pages of the whole website; an address that is in "commands" too is shown once. */
    site: Command[];
    connectedCallback(): void;
    disconnectedCallback(): void;
    open(): void;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-palette": UiPalette;
    }
}
