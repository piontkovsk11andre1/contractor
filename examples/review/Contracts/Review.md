# Review

Assess one passage against the caller's criterion and submit a finding the author can act on.

## Parameters

| Name | Type | Required | Description |
| --- | --- | --- | --- |
| subject | string | yes | The passage to review. |
| criteria | string | yes | The criterion to apply. |
| checkQuote | function | yes | Accepts a `quote` string; throws if the quotation does not match the source. |

## Prompt

Review the passage against the supplied criterion. For unfamiliar booking terms, use the glossary if its MCP endpoint is available.

```do-md
Review this passage:
{% doc.writeRaw(data.args.subject); %}

Criterion: {% doc.writeRaw(data.args.criteria); %}

If lookupTerm is available, use it for unfamiliar booking terms. If a term remains unclear, flag it in the finding. If the passage is ambiguous, call checkQuote to confirm the wording you intend to cite. Then call submitReview with your finding and explain what the author needs to clarify.
```

## Tools

| Server | Transport | Connection | Tool |
| --- | --- | --- | --- |
| booking-glossary | http | `{"url":"http://127.0.0.1:8080/mcp","headers":[]}` | lookupTerm |

## Callbacks

| Name | Type | Description | Completes the run |
| --- | --- | --- | --- |
| [checkQuote](#checkquote) | js | Check whether the passage contains an exact quotation. | No |
| [submitReview](#submitreview) | contract | Pass the finding to the recording contract. | Yes |

### checkQuote

The agent supplies `quote`. If it does not match the passage exactly, including capitalization, the agent can correct it and try again.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| quote | nonempty string | Yes | Exact text to check against the source passage. |

```js
await checkQuote(quote);
```

### submitReview

The review completes when Record Finding successfully records the submitted finding.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| finding | nonempty string | Yes | The reviewer's finding to record. |

**Contract:** [Record Finding](Record%20Finding.md)

| Argument | Source |
| --- | --- |
| `finding` | `finding` |
| `verifyCitation` | `checkQuote` |

#### Session Configuration

| Option | Value (JSON) |
| --- | --- |
| `timeoutMs` | `30000` |

## Session Configuration

| Option | Value (JSON) |
| --- | --- |
| `model` | `"example/precise-reviewer"` |
