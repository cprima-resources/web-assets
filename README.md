# web-assets

Shared stylesheets, scripts, free fonts and icons for websites, served at `https://assets.cprima.net`. The start page
shows everything in use.

| Folder in `public` | Content | Licence |
|---|---|---|
| `theme/0.1.0` | Solarized light and dark, theme switcher, colours for icons and components | Apache 2.0; the palette MIT |
| `fontawesome/7.3.1` | Font Awesome Free, unchanged: `css`, `webfonts`, `svgs` | see `LICENSE.txt` there |
| `webawesome/3.16.0` | Web Awesome, free edition, files for direct use in a page | MIT |
| `ui/0.1.0-alpha.1` | Layouts, elements and patterns of the brand, made from `src/ui` | Apache 2.0 |
| `ui/0.1.0-alpha.1/contracts` | The data that the elements read, as JSON Schema files | Apache 2.0 |
| `fonts/0.1.0-alpha.1` | Linux Libertine, Linux Biolinum and Noto Sans Mono as woff2 | see `licences` there |
| `packages/filter`, `packages/gift` | Our own packages for filter expressions and question files, unchanged | see `LICENSE` there |
| `reveal/6.0.2` | Reveal.js for slides, with its plugins | MIT |
| `site` | The default footer of all websites | Apache 2.0 |

**A published folder is not changed any more.** A change gets a new version folder, so no website changes by itself.
`site` is the only exception. Our own versions stay at `0.0.*` or `0.1.*`.

Every element and pattern is shown in use at <https://cprima-resources.github.io/pages-template/>.

## Change something in `ui`

1. Raise the version in `package.json` when the present one has been published: only the last number or the alpha counter.
2. Change `src/ui`, never `public/ui`. Then `npm ci` once, and `npm run build`.
3. Show the change in the repository pages-template, and test both together there:
   `uv run tests/check.py BROWSER --assets ../web-assets/public`
4. Push this repository first and pages-template second. The workflow there waits until the new version is published.
   Both run only the quick checks: run the test of step 3 before you push.

## Use in a website

```html
<head>
  <script src="https://assets.cprima.net/theme/0.1.0/theme.js"></script>
  <link rel="stylesheet" href="https://assets.cprima.net/webawesome/3.16.0/styles/webawesome.css">
  <link rel="stylesheet" href="https://assets.cprima.net/fontawesome/7.3.1/css/all.min.css">
  <link rel="stylesheet" href="https://assets.cprima.net/theme/0.1.0/theme.css">
  <link rel="stylesheet" href="https://assets.cprima.net/theme/0.1.0/fontawesome.css">
  <link rel="stylesheet" href="https://assets.cprima.net/theme/0.1.0/webawesome.css">
  <script type="module" src="https://assets.cprima.net/theme/0.1.0/components.js"></script>
</head>
```

`<theme-switcher></theme-switcher>` shows the list: automatic (follows the device), Solarized light, Solarized dark, and
the website's own themes. Leave out the lines of a library the website does not use.

## A website's own theme

Its stylesheet gives the names their values; leave none out:

```css
[data-theme="mine"] {
  color-scheme: light;
  --theme-ground: #ffffff;   --theme-surface: #f0f2f4;  --theme-border: #9aa5ae;
  --theme-text: #1b2227;     --theme-quiet: #55616a;    --theme-accent: #7a2e8f;
  --theme-success: #256b34;  --theme-warning: #7a5600;  --theme-danger: #a92a22;
  --theme-brand: #7a2e8f;    --theme-on-brand: #ffffff;
}
```

Directly after `theme.js`:

```html
<script>
  themes.add({ id: "mine", label: "My theme", scheme: "light" });
  themes.automatic({ light: "mine" });   // optional: "automatic" chooses it on a light device
</script>
```

## The footer of a website

1. Load `ui.css` and `ui.js` of a version in `public/ui`.
2. Put `<footer data-region="footer"><site-footer></site-footer></footer>` at the end of the body. It shows the default,
   `public/site/footer.json`.
3. Give the website a file `footer.json` with what is different, and name it in the site object of the header:
   `footer: "footer.json"`. It has to say the repository (`public` or `private`; a private one is not named) and the licence.
   Left out means inherited, a value replaces, `null` removes, a new id adds; `order` lists ids.
   The schema is `public/site/footer-override.schema.json`.
4. A single page changes it again with `<script type="application/json">` inside the element.
5. When publishing, run `tools/footer.mjs` of the repository pages-template on the copy that is uploaded. It writes the
   finished footer into the pages, for readers without JavaScript, and fails on mistakes. With `--release` it also fails
   while contact, Impressum or privacy have no address, or one was removed without a reason.
6. Let the workflow write `build.json` (`version`, `commit`, `buildTime` in UTC) beside the start page.

**To change what all websites share,** edit `public/site/footer.json`, run `uv run tests/footer.py` and
`node tests/footer.mjs`, and push. All websites show it after the next reload. This file has no version folder: it is the
only published file that changes. Another form of the file needs a new `schemaVersion`; an older footer then keeps what was
written into its page.

## Pro icons

No Pro files are stored here. A website that needs them loads its own kit and leaves out `all.min.css`. For Pro icons
inside components, put `data-fa-kit-code="<code>"` on `<html>`. **This was not tried yet.**

## Check

Without a browser, after the build, with pages-template beside this folder:

    node tests/contracts.mjs && node tests/lanes.mjs && node tests/cloud.mjs && node tests/footer.mjs
    node tests/puzzles.mjs ../pages-template/public/fixtures/games
    node tests/versions.mjs ../pages-template
    node tests/frozen.mjs COMMIT          the folders published with that commit are unchanged
    uv run tests/footer.py

`uv run --no-project python tests/check.py <path of a Chromium-based browser>` opens the start page in a hidden browser,
on a light and a dark device. It checks choosing and keeping a theme, an own theme, 31 pairs of text and background per
theme for a contrast of at least 4.5:1, icons and components, and that nothing is loaded from elsewhere.
