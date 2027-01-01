interface Site {
    root: string;
    name: string;
    icon?: string;
    home: string;
    links: Record<string, string>;
    band?: {
        icon?: string;
        text: string;
        link?: string;
        href?: string;
    };
    search?: string;
    /** What the footer changes; footer.ts reads it. */
    footer?: string;
}
interface Window {
    site?: Site;
}
