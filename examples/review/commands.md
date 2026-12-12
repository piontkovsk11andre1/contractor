# Review commands

## Command: record-finding

Write a review finding to the invocation log.

### Parameters

| Name | Type | Required | Default | CLI | Description |
| --- | --- | --- | --- | --- | --- |
| finding | string | yes | | 1 | The reviewer's original finding. |

### Returns

| Type | Description |
| --- | --- |
| void | Completion indicates the log call succeeded. |

### Handler

```js
context.log.info("Review finding", { finding: args.finding });
```
