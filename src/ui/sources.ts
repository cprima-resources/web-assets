// Where components and icons come from. Without any setting: the free files beside this folder. A website that has Pro
// says so on its <html> element, with its own address or its own files; what does not load is replaced by the free files.
//
//   data-ui-components="/own/components"        its own copy of the component library (the folder "dist-cdn")
//   data-ui-components-kit="https://.../x.js"   its own kit for components
//   data-ui-icons="/own/icons"                  its own copy of the icons, with the folders css and svgs
//   data-ui-icons-kit="https://.../x.js"        its own kit for icons
//
// The result is written to data-ui-sources, for instance "components:free icons:own".
type Origin = "free" | "own" | "kit";
interface Paths { setBasePath(path: string): void; setIconPath(path: string): void }

const here = (path: string): string => new URL(path, import.meta.url).href;
const FREE_COMPONENTS = here("../../webawesome/3.16.0");
const FREE_ICONS = here("../../fontawesome/7.3.1");

const append = (made: HTMLScriptElement | HTMLLinkElement): Promise<void> => new Promise((done, failed) => {
  made.addEventListener("load", () => done());
  made.addEventListener("error", () => { made.remove(); failed(new Error("not loaded")); });
  document.head.append(made);
});
const script = (src: string): Promise<void> => append(Object.assign(document.createElement("script"), { src, crossOrigin: "anonymous" }));
const style = (href: string): Promise<void> => append(Object.assign(document.createElement("link"), { rel: "stylesheet", href }));

async function attempt(what: string, work: () => Promise<unknown>): Promise<boolean> {
  try {
    await work();
    return true;
  } catch {
    console.warn(`The website's own ${what} could not be loaded; the free files are used.`);
    return false;
  }
}

async function load(): Promise<{ components: Origin; icons: Origin }> {
  const { uiComponents, uiComponentsKit, uiIcons, uiIconsKit, faKitCode } = document.documentElement.dataset;
  const own = (path: string): string => new URL(path, document.baseURI).href.replace(/\/$/, "");
  let icons: Origin = faKitCode ? "kit" : "free";
  let iconPath = FREE_ICONS;
  if (uiIconsKit && await attempt("icons", () => script(uiIconsKit))) icons = "kit";
  else if (uiIcons && await attempt("icons", () => style(`${own(uiIcons)}/css/all.min.css`))) {
    icons = "own";
    iconPath = own(uiIcons);
  }
  const start = async (folder: string): Promise<void> => {
    const paths = await import(`${folder}/utilities/base-path.js`) as Paths;
    paths.setBasePath(folder);
    if (!faKitCode) paths.setIconPath(`${iconPath}/svgs`);
    await import(`${folder}/webawesome.loader.js`);
  };
  if (uiComponentsKit && await attempt("components", () => script(uiComponentsKit))) return { components: "kit", icons };
  if (uiComponents && await attempt("components", () => start(own(uiComponents)))) return { components: "own", icons };
  await start(FREE_COMPONENTS);
  return { components: "free", icons };
}

/** Settled when the components can be used. */
export const sources = load().then((found) => {
  document.documentElement.dataset.uiSources = `components:${found.components} icons:${found.icons}`;
  return found;
});
