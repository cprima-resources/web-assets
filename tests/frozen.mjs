// A published folder with a version never changes: websites rely on it, and browsers keep it. Compares with a commit that was
// published. Run: node tests/frozen.mjs COMMIT
// Exempt is public/site/, which every website reads anew, and what stands directly in public/.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const [base] = process.argv.slice(2);
assert.ok(base, "name the commit that was published last");
const git = (...words) => execFileSync("git", words, { encoding: "utf8", maxBuffer: 1 << 28 }).split("\n").filter(Boolean);
/** public/ui/0.1.0/ui.js and public/packages/gift/0.1.0/gift.js: the folder up to the version. */
const folder = (file) => /^public\/(?!site\/)(?:[\w-]+\/){1,2}\d[\w.-]*(?=\/)/.exec(file)?.[0];
const published = new Set(git("ls-tree", "-r", "--name-only", base, "public/").map(folder).filter(Boolean));
assert.ok(published.size >= 3, `only ${published.size} folders with a version in ${base}`);
// Against the working copy, so that it can also be run before a commit; files that git does not know yet count as well.
const changed = [...git("diff", "--name-only", "--no-renames", base, "--", "public/"), ...git("ls-files", "--others", "--exclude-standard", "--", "public/")];
const wrong = changed.filter((file) => published.has(folder(file)));
assert.deepEqual(wrong, [], "a published folder was changed; give the change a new version");
console.log(`${published.size} published folders are as they were`);
