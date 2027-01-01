import { type ChartData, UiChart } from "./charts.js";
export interface Ancestor {
    name: string;
    years?: string;
    note?: string;
    ended?: boolean;
    children?: Ancestor[];
}
export interface GenealogyData extends ChartData {
    origin: Ancestor;
}
export declare class UiGenealogy extends UiChart<GenealogyData> {
    protected check({ origin }: GenealogyData): void;
    protected draw({ origin }: GenealogyData): Node;
    protected rows(): undefined;
}
export interface TopologyData extends ChartData {
    zones: {
        id: string;
        label: string;
        nodes: {
            id: string;
            label: string;
            note?: string;
        }[];
    }[];
    links: {
        from: string;
        to: string;
        label: string;
        state?: "works" | "weak" | "broken";
    }[];
}
export declare class UiTopology extends UiChart<TopologyData> {
    protected check({ zones, links }: TopologyData): void;
    protected draw({ title, zones, links }: TopologyData, width: number): Node;
    protected rows({ zones, links }: TopologyData): {
        head: string[];
        rows: string[][];
    };
}
export interface MarketData extends ChartData {
    /** What the numbers count, and the names of the points in time, oldest first. */
    unit: string;
    times: string[];
    rows: {
        name: string;
        values: (number | null)[];
    }[];
    /** The name of the row that is drawn large; the first one otherwise. */
    large?: string;
}
export declare class UiMarket extends UiChart<MarketData> {
    #private;
    protected check({ unit, times, rows, large }: MarketData): void;
    protected draw({ unit, times, rows, large, title }: MarketData, width: number): Node;
    protected rows({ times, rows }: MarketData): {
        head: string[];
        rows: string[][];
        right: boolean[];
    };
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-genealogy": UiGenealogy;
        "ui-topology": UiTopology;
        "ui-market": UiMarket;
    }
}
