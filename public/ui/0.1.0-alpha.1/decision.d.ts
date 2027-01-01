import { type Scene } from "./diagram.js";
import { FileView } from "./process-diagram.js";
export interface DecisionReading {
    title: string;
    scene?: Scene;
    notes: string[];
    inFile: number;
    drawn: number;
    tables: number;
    rules: number;
    unknown: number;
}
export declare class UiDecision extends FileView {
    #private;
    protected readonly endings = ".dmn,.xml";
    reading?: DecisionReading;
    protected draw(text: string, file: string): HTMLElement[];
    protected drawn(): void;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-decision": UiDecision;
    }
}
