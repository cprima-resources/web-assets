export interface Box {
    x: number;
    y: number;
    width: number;
    height: number;
}
export type Shape = "rounded-rectangle" | "ellipse";
export type Side = "top" | "bottom" | "left" | "right";
export type Role = "brand" | "accent" | "success" | "warning" | "danger";
export interface Target {
    elementId: string;
}
export type Annotation = {
    kind: "dim";
    strength?: number;
    holes?: {
        shape?: Shape;
        box: Box;
        target?: Target;
    }[];
} | {
    kind: "rectangle" | "highlight";
    shape?: Shape;
    box: Box;
    label?: string;
    labelAt?: Side;
    role?: Role;
    target?: Target;
};
export interface Annotated {
    src: string;
    alt: string;
    width: number;
    height: number;
    annotations: Annotation[];
}
/** What is wrong with a list of annotations for a picture of this size, beyond its form; or nothing. */
export declare function misplaced(annotations: Annotation[], width: number, height: number): string | undefined;
export declare class UiAnnotated extends HTMLElement {
    show({ src, alt, width, height, annotations }: Annotated): void;
}
declare global {
    interface HTMLElementTagNameMap {
        "ui-annotated": UiAnnotated;
    }
}
