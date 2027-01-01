import { type ChartData, UiChart } from "./charts.js";
export interface StrataData extends ChartData {
    unit?: string;
    layers: {
        label: string;
        value: number | null;
    }[];
    omitted?: string;
}
export declare class UiStrata extends UiChart<StrataData> {
    #private;
    protected readonly hint = "Point at a layer, touch it, or use the arrow keys.";
    protected check({ layers, omitted }: StrataData): void;
    protected draw({ layers, unit, omitted }: StrataData, width: number): Node;
    protected rows({ layers, unit }: StrataData): {
        head: string[];
        rows: string[][];
        right: boolean[];
    };
}
export interface IncidentData extends ChartData {
    events: {
        time: string;
        title: string;
        text?: string;
    }[];
}
export declare class UiIncident extends UiChart<IncidentData> {
    protected check({ events }: IncidentData): void;
    protected draw({ events }: IncidentData, width: number): Node;
    protected rows({ events }: IncidentData): {
        head: string[];
        rows: string[][];
    };
}
export interface ChecklistData extends ChartData {
    mode: "challenge-response" | "read-do";
    code?: string;
    revision?: string;
    /** When to use it, for "read-do". */
    condition?: string;
    items: ({
        challenge: string;
        response: string;
    } | {
        action: string;
    })[];
}
export declare class UiChecklist extends UiChart<ChecklistData> {
    protected check({ mode, items, condition }: ChecklistData): void;
    protected draw({ mode, code, revision, condition, items }: ChecklistData): Node;
    protected rows(): undefined;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-strata": UiStrata;
        "ui-incident": UiIncident;
        "ui-checklist": UiChecklist;
    }
}
