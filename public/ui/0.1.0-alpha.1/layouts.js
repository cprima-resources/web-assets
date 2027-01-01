export const layouts = fetch(new URL("layouts.json", import.meta.url)).then((answer) => answer.json());
/** What is wrong with the layout of this page; an empty list when nothing is. */
export async function checkLayout(page = document) {
    const known = await layouts;
    const id = page.documentElement.dataset.layout;
    const layout = known.layouts.find((entry) => entry.id === id);
    if (!layout)
        return [`"${id}" is not in layouts.json`];
    const problems = layout.status === "implemented" ? [] : [`"${id}" is planned, not implemented`];
    const used = [...page.querySelectorAll("[data-region]")].map((part) => part.dataset.region);
    const footers = [...page.querySelectorAll("body > footer > site-footer")];
    await Promise.all(footers.map((footer) => footer.ready));
    const ends = footers.map((footer) => `footer-${footer.variant}`).join();
    const wanted = layout.end.startsWith("footer-") ? layout.end : "";
    if (ends !== wanted)
        problems.push(`the layout "${id}" ends with ${wanted || "no footer"}, and the page with ${ends || "none"}`);
    for (const footer of footers)
        problems.push(...footer.problems.map((problem) => `footer: ${problem}`));
    for (const name of layout.regions)
        if (!used.includes(name))
            problems.push(`the region "${name}" is missing`);
    for (const name of new Set(used)) {
        if (!known.regions.includes(name))
            problems.push(`"${name}" is not a region`);
        if (used.indexOf(name) !== used.lastIndexOf(name))
            problems.push(`the region "${name}" is there twice`);
    }
    return problems;
}
