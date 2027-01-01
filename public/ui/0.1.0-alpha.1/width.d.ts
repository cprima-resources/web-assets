interface Window {
    widths: {
        readonly list: {
            id: string;
            label: string;
        }[];
        readonly choice: string;
        choose(id: string): void;
        reset(): void;
    };
}
