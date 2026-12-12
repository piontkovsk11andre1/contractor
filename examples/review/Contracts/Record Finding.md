# Record finding

Write the submitted finding to the review log without rewording it.

## Parameters

| Name | Type | Required | Description |
| --- | --- | --- | --- |
| finding | string | yes | The finding supplied by the reviewer. |
| verifyCitation | function | yes | Accepts a `quote` string; throws if the quotation does not match the source. |

## Prompt

```do-md
The reviewer has submitted the following finding. If it quotes the passage, call verifyCitation with the quoted text before recording. If verification fails, report the mismatch without recording. Otherwise call record once to log the finding verbatim.
{% doc.writeRaw(data.args.finding); %}
```

## Callbacks

| Name | Type | Description | Completes the run |
| --- | --- | --- | --- |
| [verifyCitation](#verifycitation) | js | Verify an exact quote against the source passage. | No |
| [record](#record) | command | Log the original finding using the `record-finding` Rundown command. | Yes |

### verifyCitation

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| quote | nonempty string | Yes | Exact text to check against the source passage. |

```js
await verifyCitation(quote);
```

### record

**Command:** `record-finding` in the [review command catalog](../commands.md).

This callback takes no arguments. The finding comes from the contract parameters.

| Argument | Source |
| --- | --- |
| `finding` | `finding` |
