const here = (path) => new URL(path, import.meta.url).href;
const FREE_COMPONENTS = here("../../webawesome/3.16.0");
const FREE_ICONS = here("../../fontawesome/7.3.1");
const append = (made) => new Promise((done, failed) => {
    made.addEventListener("load", () => done());
    made.addEventListener("error", () => { made.remove(); failed(new Error("not loaded")); });
    document.head.append(made);
});
const script = (src) => append(Object.assign(document.createElement("script"), { src, crossOrigin: "anonymous" }));
const style = (href) => append(Object.assign(document.createElement("link"), { rel: "stylesheet", href }));
async function attempt(what, work) {
    try {
        await work();
        return true;
    }
    catch {
        console.warn(`The website's own ${what} could not be loaded; the free files are used.`);
        return false;
    }
}
async function load() {
    const { uiComponents, uiComponentsKit, uiIcons, uiIconsKit, faKitCode } = document.documentElement.dataset;
    const own = (path) => new URL(path, document.baseURI).href.replace(/\/$/, "");
    let icons = faKitCode ? "kit" : "free";
    let iconPath = FREE_ICONS;
    if (uiIconsKit && await attempt("icons", () => script(uiIconsKit)))
        icons = "kit";
    else if (uiIcons && await attempt("icons", () => style(`${own(uiIcons)}/css/all.min.css`))) {
        icons = "own";
        iconPath = own(uiIcons);
    }
    const start = async (folder) => {
        const paths = await import(`${folder}/utilities/base-path.js`);
        paths.setBasePath(folder);
        if (!faKitCode)
            paths.setIconPath(`${iconPath}/svgs`);
        await import(`${folder}/webawesome.loader.js`);
    };
    if (uiComponentsKit && await attempt("components", () => script(uiComponentsKit)))
        return { components: "kit", icons };
    if (uiComponents && await attempt("components", () => start(own(uiComponents))))
        return { components: "own", icons };
    await start(FREE_COMPONENTS);
    return { components: "free", icons };
}
/** Settled when the components can be used. */
export const sources = load().then((found) => {
    document.documentElement.dataset.uiSources = `components:${found.components} icons:${found.icons}`;
    return found;
});
