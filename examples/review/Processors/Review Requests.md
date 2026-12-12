# Review requests

The pattern captures the paragraph under `Review request` in the notes. Use `match` for a report of the passages it captures. Use `run` to review the notes: it finds each passage, logs its citation, and sends it to the reviewer.

## Parameters

| Name | Type | Required | Description |
| --- | --- | --- | --- |
| criteria | string | yes | The question the caller wants the reviewer to answer. |

## Pattern

```do-md
{%
doc.rawUntil("## Review request");
doc.query(match => {
  match.literal("## Review request\n\n");
  match.paragraph().as("passage");
});
doc.rawRest();
%}
```

## Actions

| Name | Type | Description |
| --- | --- | --- |
| [cite](#cite) | js | Log a citation for the matched passage. |
| [review](#review) | contract | Check the passage against the caller’s criterion. |

### cite

```js
console.info({ file: source.path, quote: match.passage });
```

### review

**Contract:** [Review](../Contracts/Review.md)

| Argument | Source |
| --- | --- |
| `subject` | `match.passage` |
| `criteria` | `criteria` |
| `checkQuote` | [checkQuote](#checkquote) |

#### Session Configuration

| Option | Value (JSON) |
| --- | --- |
| `model` | `"example/reviewer"` |
| `timeoutMs` | `120000` |

#### checkQuote

```js
function checkQuote(quote) {
  if (!match.passage.includes(quote)) {
    throw new Error("Quote the passage exactly, including capitalization.");
  }
  console.info({ file: source.path, verifiedQuote: quote });
}
```
