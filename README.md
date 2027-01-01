# web-assets

Shared stylesheets, scripts, free fonts and icons for websites, served at `https://assets.cprima.net`. The start page
shows everything in use.

| Folder in `public` | Content | Licence |
|---|---|---|
| `theme/0.1.0` | Solarized light and dark, theme switcher, colours for icons and components | Apache 2.0; the palette MIT |
| `fontawesome/7.3.1` | Font Awesome Free, unchanged: `css`, `webfonts`, `svgs` | see `LICENSE.txt` there |
| `webawesome/3.16.0` | Web Awesome, free edition, files for direct use in a page | MIT |

**A published folder is not changed any more.** A change gets a new version folder, so no website changes by itself.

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

## Pro icons

No Pro files are stored here. A website that needs them loads its own kit and leaves out `all.min.css`. For Pro icons
inside components, put `data-fa-kit-code="<code>"` on `<html>`. **This was not tried yet.**

## Check

`uv run --no-project python tests/check.py <path of a Chromium-based browser>` opens the start page in a hidden browser,
on a light and a dark device. It checks choosing and keeping a theme, an own theme, 31 pairs of text and background per
theme for a contrast of at least 4.5:1, icons and components, and that nothing is loaded from elsewhere.
