const MAIN = new Set(["main", "master", "trunk"]);
export function lanesOf(commits) {
    const rows = new Map(commits.map(({ id }, row) => [id, row]));
    const parents = commits.map((commit) => [...new Set(commit.parents)]);
    // ---- branches
    const has = (test) => commits.flatMap(({ refs = [] }, row) => refs.some(test) ? [row] : []);
    const head = has(({ kind }) => kind === "head")[0] ?? has(({ kind, name }) => kind === "branch" && MAIN.has(name))[0] ?? 0;
    const branchOf = new Array(commits.length).fill(-1);
    const branches = [];
    for (const start of [head, ...has(({ kind }) => kind === "branch"), ...commits.keys()]) {
        if (branchOf[start] !== -1 || !commits.length)
            continue;
        const found = [];
        for (let row = start; row !== undefined && branchOf[row] === -1; row = rows.get(parents[row][0] ?? "")) {
            branchOf[row] = branches.length;
            found.push(row);
        }
        branches.push({ rows: found, from: found[0], to: found.at(-1), lane: -1 });
    }
    const plans = [];
    const detours = [];
    parents.forEach((all, child) => all.forEach((id, which) => {
        const parent = rows.get(id);
        if (parent === undefined) {
            plans.push({ child, parent: -1, id, kind: "cut" });
            return;
        }
        const own = branches[branchOf[child]];
        const other = branches[branchOf[parent]];
        if (!which) {
            if (own !== other)
                own.to = Math.max(own.to, parent - 1);
            plans.push({ child, parent, id, kind: own === other ? "same" : "fork" });
            return;
        }
        if (other.rows[0] === parent)
            other.from = Math.min(other.from, child + 1); // the lane begins at the merge
        else if (other.rows.some((row) => row > child && row < parent) || own === other) {
            const detour = { from: child + 1, to: parent - 1, lane: -1 };
            detours.push(detour);
            plans.push({ child, parent, id, kind: "merge", detour });
            return;
        }
        plans.push({ child, parent, id, kind: "merge" });
    }));
    // ---- the first lane that is free; one row stays empty between two that follow each other, so that they do not look like one
    if (branches.length)
        branches[0].from = 0;
    const ends = [];
    const first = branches[0];
    const wanted = [...branches, ...detours].map((one, order) => ({ one, order })).sort((a, b) => Number(b.one === first) - Number(a.one === first) || a.one.from - b.one.from || a.order - b.order);
    for (const { one } of wanted) {
        let lane = ends.findIndex((end) => end + 1 < one.from);
        if (lane < 0)
            lane = ends.length;
        one.lane = lane;
        ends[lane] = one.to;
    }
    const dots = branchOf.map((branch) => branches[branch].lane);
    const lines = plans.map(({ child, parent, id, kind, detour }) => {
        const [a, b] = [dots[child], dots[parent] ?? 0];
        const line = (lane, ...points) => ({
            child: commits[child].id, parent: id, kind, lane, points: points.filter(([x, y], at) => !at || x !== points[at - 1][0] || y !== points[at - 1][1]),
        });
        if (kind === "cut")
            return id === parents[child][0] ? line(a, [a, child], [a, child + .5]) : line(a, [a, child], [a + .4, child + .5]);
        if (kind === "same")
            return line(a, [a, child], [a, parent]);
        if (kind === "fork")
            return line(a, [a, child], [a, parent - 1], [b, parent]);
        return detour ? line(b, [a, child], [detour.lane, child + 1], [detour.lane, parent - 1], [b, parent]) : line(b, [a, child], [b, child + 1], [b, parent]);
    });
    return { width: Math.max(1, ends.length), dots, lines };
}
/** The line as the "d" of an SVG path. A change of the lane is a bend between two rows. */
export function pathOf({ points }, x, y) {
    const short = (value) => Math.round(value * 100) / 100;
    return points.map(([lane, row], at) => {
        const [px, py] = [short(x(lane)), short(y(row))];
        if (!at)
            return `M${px} ${py}`;
        const [before, above] = points[at - 1];
        if (before === lane || row - above < 1)
            return `L${px} ${py}`;
        const middle = short((y(above) + y(row)) / 2);
        return `C${short(x(before))} ${middle} ${px} ${middle} ${px} ${py}`;
    }).join("");
}
/** The commit itself and everything it builds on, as far as the file goes. */
export function ancestryOf(commits, id) {
    const known = new Map(commits.map((commit) => [commit.id, commit.parents]));
    const found = new Set();
    const open = known.has(id) ? [id] : [];
    while (open.length) {
        const next = open.pop();
        if (found.has(next))
            continue;
        found.add(next);
        open.push(...known.get(next).filter((parent) => known.has(parent)));
    }
    return found;
}
