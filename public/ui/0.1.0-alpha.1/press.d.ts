import { type ChartData, UiChart } from "./charts.js";
import { type ContractName, type Contracts, type History } from "./contracts.js";
interface Axis {
    label: string;
    unit?: string;
}
export interface PlotData extends ChartData {
    kind: "line" | "bar" | "scatter";
    x: Axis;
    y: Axis;
    series: {
        label: string;
        points: {
            x: number | string;
            y: number | null;
            label?: string;
        }[];
    }[];
}
export declare class UiPlot extends UiChart<PlotData> {
    #private;
    protected readonly hint = "Point at a mark, touch it, or use the arrow keys.";
    protected check({ kind, x, y, series }: PlotData): void;
    protected draw({ kind, x, y, series }: PlotData, width: number): Node;
    protected rows({ x, y, series }: PlotData): {
        head: string[];
        rows: string[][];
        right: boolean[];
    };
}
/** What breaks the contract is said in the words of the contract. */
export declare function kept<Name extends ContractName>(name: Name, data: unknown): Contracts[Name];
/** timeline/1, with "direction" across or down as an attribute. Long ones show thirty events, and more when asked. */
export declare class UiTimeline extends UiChart<History & ChartData> {
    #private;
    protected check(data: History & ChartData): void;
    protected draw({ events }: History & ChartData, width: number): Node;
    protected rows(): undefined;
}
export interface DiagramData extends ChartData {
    parts: {
        id: string;
        label: string;
        note?: string;
        col: number;
        row: number;
    }[];
    links: {
        from: string;
        to: string;
        label?: string;
        both?: boolean;
    }[];
}
export declare class UiDiagram extends UiChart<DiagramData> {
    protected readonly hint = "Point at a part, touch it, or use the arrow keys.";
    protected check({ parts, links }: DiagramData): void;
    protected draw({ parts, links }: DiagramData, width: number): Node;
    protected rows({ parts, links }: DiagramData): {
        head: string[];
        rows: string[][];
    };
}
export interface TableData extends ChartData {
    columns: {
        id: string;
        label: string;
        unit?: string;
        decimals?: number;
    }[];
    rows: {
        label: string;
        values: Record<string, number | string | null>;
    }[];
    sum?: string;
}
export declare class UiDataTable extends UiChart<TableData> {
    protected check({ columns, rows, sum }: TableData): void;
    protected draw({ title, columns, rows, sum }: TableData): Node;
    protected rows(): undefined;
}
/** <ui-units value="7" of="10" label="people read on a phone"></ui-units> */
export declare class UiUnits extends HTMLElement {
    connectedCallback(): void;
}
export interface ClassifiedsData extends ChartData {
    lang?: string;
    groups: {
        title: string;
        items: {
            title: string;
            text: string;
            price?: string;
            contact?: string;
        }[];
    }[];
}
export declare class UiClassifieds extends UiChart<ClassifiedsData> {
    protected check({ groups }: ClassifiedsData): void;
    protected draw({ groups, lang }: ClassifiedsData): Node;
    protected rows(): undefined;
}
export interface DirectoryData extends ChartData {
    entries: {
        name: string;
        what: string;
        place?: string;
        contact: string;
    }[];
}
export declare class UiDirectory extends UiChart<DirectoryData> {
    protected check({ entries }: DirectoryData): void;
    protected draw({ entries }: DirectoryData): Node;
    protected rows(): undefined;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-plot": UiPlot;
        "ui-timeline": UiTimeline;
        "ui-diagram": UiDiagram;
        "ui-data-table": UiDataTable;
        "ui-units": UiUnits;
        "ui-classifieds": UiClassifieds;
        "ui-directory": UiDirectory;
    }
}
export {};
