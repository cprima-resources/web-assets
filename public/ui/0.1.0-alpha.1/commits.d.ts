import type { Commits } from "./contracts.js";
import { View } from "./view.js";
export declare class UiCommits extends View<"commits"> {
    #private;
    protected readonly contract = "commits";
    get selected(): string | undefined;
    set selected(id: string | undefined);
    connectedCallback(): void;
    disconnectedCallback(): void;
    protected draw(data: Commits): void;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-commits": UiCommits;
    }
}
