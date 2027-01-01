export declare class UiStatus extends HTMLElement {
    connectedCallback(): void;
    set(name: string, text: string): void;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-status": UiStatus;
    }
}
