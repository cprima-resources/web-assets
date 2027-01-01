// Runs inside the overview page, in a real browser; tests/check.py starts it and reads the result.
const problems = [];
const expect = (fine, what) => { if (!fine) problems.push(what); };
const root = document.documentElement;
const frame = () => new Promise((done) => setTimeout(done, 400));

const canvas = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
const probe = document.body.appendChild(document.createElement("span"));
function light(name) {
  probe.style.color = "";
  probe.style.color = `var(${name})`;
  canvas.clearRect(0, 0, 1, 1);
  canvas.fillStyle = getComputedStyle(probe).color;
  canvas.fillRect(0, 0, 1, 1);
  const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((v) => (v /= 255, v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [high, low] = [light(a), light(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

const pairs = [["--theme-on-brand", "--theme-brand"], ["--wa-color-text-normal", "--wa-color-surface-default"],
  ["--wa-color-text-quiet", "--wa-color-surface-default"], ["--wa-color-text-link", "--wa-color-surface-default"]];
for (const tone of ["text", "quiet", "accent", "success", "warning", "danger"]) {
  for (const ground of ["ground", "surface"]) pairs.push([`--theme-${tone}`, `--theme-${ground}`]);
}
for (const group of ["brand", "success", "warning", "danger", "neutral"]) {
  for (const level of ["quiet", "normal", "loud"]) pairs.push([`--wa-color-${group}-on-${level}`, `--wa-color-${group}-fill-${level}`]);
}

await customElements.whenDefined("wa-button");
await customElements.whenDefined("wa-callout");
await customElements.whenDefined("wa-icon");
await frame();

const select = document.querySelector("theme-switcher select");
expect([...select.options].map((o) => o.value).join() === "automatic,solarized-light,solarized-dark,example", "the list of themes");
expect(themes.choice === "automatic", "automatic is the start");
const device = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
expect(root.dataset.theme === `solarized-${device}`, "automatic follows the device");

const grounds = new Set();
const lowest = {};
for (const theme of ["solarized-light", "solarized-dark", "example"]) {
  select.value = theme;
  select.dispatchEvent(new Event("change"));
  await frame();
  expect(root.dataset.theme === theme && localStorage.getItem("theme") === theme, `${theme} is chosen and kept`);
  const dark = theme === "solarized-dark";
  expect(root.classList.contains("wa-dark") === dark && root.classList.contains("wa-light") === !dark, `${theme}: class for the components`);
  expect(getComputedStyle(root).colorScheme === (dark ? "dark" : "light"), `${theme}: colour scheme`);
  grounds.add(getComputedStyle(document.body).backgroundColor);
  lowest[theme] = Infinity;
  for (const [a, b] of pairs) {
    const value = contrast(a, b);
    lowest[theme] = Math.min(lowest[theme], Math.round(value * 100) / 100);
    expect(value >= 4.5, `${theme}: ${a} on ${b} is ${value.toFixed(2)}:1`);
  }
}
expect(grounds.size === 3, "each theme changes the page");

themes.automatic({ light: "example" });
themes.choose("automatic");
expect(root.dataset.theme === (device === "light" ? "example" : "solarized-dark"), "automatic can choose an own theme");
for (const wrong of [{ id: "automatic", label: "x", scheme: "light" }, { id: "a b", label: "x", scheme: "light" }, { id: "x", label: "x" }]) {
  try { themes.add(wrong); expect(false, `refuses ${JSON.stringify(wrong)}`); } catch { /* as wanted */ }
}
try { themes.choose("nothing"); expect(false, "refuses an unknown theme"); } catch { /* as wanted */ }

await document.fonts.load('900 1em "Font Awesome 7 Free"', "\uf015");
expect(document.fonts.check('900 1em "Font Awesome 7 Free"', "\uf015"), "icon font");
const drawn = () => document.querySelector("wa-icon").shadowRoot?.querySelector("svg path");
for (let wait = 0; wait < 100 && !drawn(); wait++) await new Promise((go) => setTimeout(go, 100)); // it loads by itself
expect(drawn(), "icon inside a component");
const foreign = performance.getEntriesByType("resource").map((e) => e.name).filter((n) => !n.startsWith(location.origin));
expect(foreign.length === 0, `loads from elsewhere: ${foreign}`);

await send({ device, pairs: pairs.length, lowest, problems });
