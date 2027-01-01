# @cpmf/filter

A display-filter style **language**, generic over what it filters: the parser is here, the **vocabulary** (which fields exist and what they yield for one record) is supplied by the caller. No editor dependency, no product knowledge.

```
kind == Screen                      name ~ password
depth >= 2 and name ~ init          not kind == Library
(state == read or state == partly) and image == available
annotation[name == TODO && value ~ later]
```

| Part | Meaning |
|---|---|
| `field op value` | operators `==  !=  ~  !~  >  <  >=  <=`; `~` is "contains"; text is case-insensitive; a field listed as numeric compares as a number |
| `and` `or` `not` (also `&&` `\|\|` `!`), `( )` | boolean structure; `not` binds tightest, then `and`, then `or` |
| `"quoted value"` or `'quoted value'` | a value with spaces or operator characters |
| a bare word | searches the record's text (`anyText` of the vocabulary) |
| a bare field name | tests that the field is present |
| `field[sub op value && ...]` | correlated test over a list of objects: every condition must hold for the SAME element |

**Lists.** A field yields a list of values. Positive operators (`==  ~  >  <  >=  <=`) are existential: at least one value matches. Negative operators (`!=  !~`) are universal: NO value matches, so `!=` is the exact negation of `==`, and a field with no values satisfies every negative test.

**Names.** Field names may contain capital letters, and a filter finds them in any case. Two names that differ in case only are refused.

**Numbers.** An empty value is no number: it is not equal to 0, and neither smaller nor larger than anything.

**Mistakes.** What could never match is an error with an explanation, not an empty result: a single `=`, a quote that is not closed, `>` on a text field, a word compared with a number field, a missing value. To look for a sign or for the words `and`, `or`, `not`, put them in quotes.

## Use

```ts
import { tryCompile } from '@cpmf/filter';
import type { FieldSpec } from '@cpmf/filter';

const spec: FieldSpec<Node> = {
    fields: { kind: (n) => [n.kind], name: (n) => (n.name ? [n.name] : []), depth: (n) => [String(n.depth)] },
    numeric: new Set(['depth']),
    anyText: (n) => `${n.name ?? ''} ${n.kind}`,
};
const { pred, error } = tryCompile(text, spec);   // empty text is "no filter": pred is null and error is ''
// while the box holds an invalid expression, `error` says why (show it) and `pred` is null (keep the previous view)
```

`compile` throws a `FilterError` instead; `tokenize` is exported for editors that colour the box.

In a page without a module loader, load the plain script `@cpmf/filter/global`; it defines `CpmfFilter`.
