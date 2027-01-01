import "./annotated.js";
import { type SlidePart } from "./slide-parts.js";
export declare class UiTwoPictures extends HTMLElement implements SlidePart {
    #private;
    connectedCallback(): void;
    ready(): void;
    steps(): number;
    get shown(): number;
    set shown(shown: number);
}
export declare class UiMarkedPicture extends HTMLElement implements SlidePart {
    #private;
    connectedCallback(): void;
    ready(): void;
    steps(): number;
    get shown(): number;
    set shown(shown: number);
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-two-pictures": UiTwoPictures;
        "ui-marked-picture": UiMarkedPicture;
    }
}
