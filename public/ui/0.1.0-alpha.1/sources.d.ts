type Origin = "free" | "own" | "kit";
/** Settled when the components can be used. */
export declare const sources: Promise<{
    components: Origin;
    icons: Origin;
}>;
export {};
