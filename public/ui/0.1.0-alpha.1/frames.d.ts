import "./definition.js";
import "./slide-pictures.js";
import { type Deck } from "./slides.js";
export declare class UiFrames extends HTMLElement {
    #private;
    /** The running slides; not there while it is a page. */
    deck?: Deck;
    connectedCallback(): void;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-frames": UiFrames;
    }
}
