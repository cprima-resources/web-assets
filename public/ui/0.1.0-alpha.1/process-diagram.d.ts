import { type Scene } from "./diagram.js";
import { type SlidePart } from "./slide-parts.js";
export interface ProcessReading {
    title: string;
    planes: {
        name: string;
        scene: Scene;
    }[];
    notes: string[];
    list: [kind: string, name: string, to: string][];
    inFile: number;
    drawn: number;
    unknown: number;
}
export declare function readProcess(text: string, file?: string): ProcessReading;
/** What both viewers share: loading, a file of the visitor, and saying what is wrong. */
export declare abstract class FileView extends HTMLElement {
    #private;
    protected abstract readonly endings: string;
    protected abstract draw(text: string, name: string): HTMLElement[];
    connectedCallback(): void;
    show(text: string, name?: string): void;
    protected drawn(): void;
}
export declare const remarks: (notes: string[]) => HTMLElement[];
export declare class UiProcessDiagram extends FileView implements SlidePart {
    #private;
    protected readonly endings = ".bpmn,.xml";
    reading?: ProcessReading;
    protected draw(text: string, name: string): HTMLElement[];
    protected drawn(): void;
    ready(): void;
    steps(): number;
    get shown(): number;
    set shown(shown: number);
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-process-diagram": UiProcessDiagram;
    }
}
