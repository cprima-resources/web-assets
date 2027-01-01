import "./state.js";
export type Reason = "file" | "absent" | "duplicate" | "size" | "json" | "version" | "schema";
export declare class ArtifactError extends Error {
    readonly reason: Reason;
    readonly detail: string;
    constructor(reason: Reason, detail?: string);
}
export interface Artifact {
    metadata: {
        schema: string;
        schemaVersion: string;
        kind: string;
        id: string;
        title: string;
        createdAt: string;
        producer: {
            name: string;
            version: string;
        };
        image: {
            width: number;
            height: number;
            pixelsSha256: string;
        };
        details: Record<string, unknown>;
    };
    /** The checksum of the pixels, calculated now, and whether it is the one in the metadata. */
    pixels: {
        sha256: string;
        match: boolean;
        width: number;
        height: number;
    };
}
export declare function readArtifact(file: Blob, { schemas }?: {
    schemas?: Record<string, object>;
}): Promise<Artifact>;
export declare class UiArtifact extends HTMLElement {
    #private;
    /** Schemas of further versions, by version. */
    schemas: Record<string, object>;
    connectedCallback(): void;
    load(address: string): Promise<void>;
    show(file: Blob): Promise<void>;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-artifact": UiArtifact;
    }
}
