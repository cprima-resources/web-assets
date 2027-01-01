# @cpmf/gift

Reads quiz questions in the text format GIFT into plain data. A learning platform can import the same file, so the
questions are written once.

```
::Settings:: Which file holds the settings? {
  =Config.xlsx #Correct.
  ~Main.xaml #That is the workflow.
}

The process reads its settings at the start. {T}

How many retries are set? {#3}

Name the first state. {=Init =Initialization}
```

| Kind | Written as |
|---|---|
| `choice`, one right answer | `{=right ~wrong ~wrong}` |
| `true-false` | `{T}`, or `{T#text if wrong#text if right}` |
| `number` | `{#3}`, `{#3:0.5}`, `{#1..5}` |
| `text`, every answer listed is right | `{=Init =Initialization}`, `*` stands for any text |

Also read: titles `::title::`, feedback after `#`, an explanation after `####`, `$CATEGORY:`, comments `//`, and a
backslash before `~ = # { } :`.

**Everything else is an error with its line number**: matching pairs, free texts, a gap inside a sentence, parts of the
points, several right answers in a choice, texts in HTML or Markdown. A question is never dropped silently.

## Use

```ts
import { judge, parseGift } from '@cpmf/gift';

const file = parseGift(source);        // { schema: 'questions/1', questions, errors }
file.errors;                           // [{ line, message }], one for each question that could not be read
judge(file.questions[0], 0);           // { right, feedback }; the position of the chosen answer
judge(file.questions[1], true);        // true or false
judge(file.questions[2], '3');         // the typed text
```

All texts are plain text. **They are not made safe for HTML; whoever shows them has to do that.** A question with `<`
before a letter has to begin with `[plain]`, because a platform would take it for a tag otherwise.

The right answers are part of the data. This is for practice, not for exams.

In a page without a module loader, load the plain script `@cpmf/gift/global`; it defines `CpmfGift`.
