export type NoticeKind = "info" | "success" | "warning" | "error";
export declare function notify(text: string, { kind, duration }?: {
    kind?: NoticeKind;
    duration?: number;
}): Promise<void>;
