# Contractor

Contractor lets you define an agent’s task in Markdown and decide what counts as success. For example, an agent reviewing a booking rule can check a quotation and submit a finding. The review completes when the finding has been recorded, not simply when the agent stops talking.

A **contract** defines the prompt, the parameters it accepts, and the callbacks the agent can call. A **processor** finds passages in source documents and runs an ordered list of actions for each match. Use a processor when you need to find the input; call the contract directly when you already have it.

## Try it without an agent

From your project directory, install Contractor (Node.js 22.15 or later). The package includes a [working review example](examples/review/README.md). Copy it into your project so you can edit the documents and rerun the commands:

```sh
npm install @p10i/contractor
cp -R node_modules/@p10i/contractor/examples/review ./booking-review
npx @p10i/contractor validate './booking-review/Processors/Review Requests.md'
npx @p10i/contractor match './booking-review/Processors/Review Requests.md' --sources '["booking-review/Notes.md"]'
```

`validate` returns `{"valid":true,"diagnostics":[]}`. `match` reports the location of the review request and captures the sentence “Customers can cancel their booking shortly before departure.” Edit that sentence in `Notes.md` and run `match` again to see the capture change.

## Choose a command

| Command | Use it to | Result |
| --- | --- | --- |
| `validate` | Check a processor or contract, including linked definitions and argument mappings. | Diagnostics with file and line; no handlers run. |
| `match` | See where a processor’s pattern matches your source files. | Locations and named captures; no actions run. |
| `run` | Read source files and run the processor’s actions for each match. | Execution status, or an error identifying the failing action and passage. |
| `execute` | Give a contract its arguments directly. | `completed` when its terminal callback succeeds, or `no-result` if the turn ends without it. |

`match` is an independent dry run. `run` reads the sources itself and does not consume a match report. Findings and other work products are written by actions and callbacks; the execution status tells you whether the work finished.

## Run the review with an agent

The host starts an agent through the **Agent Client Protocol (ACP)**. In the following shell example, replace `my-acp-agent` with your installed agent’s executable and supply any arguments it needs. In your copy of **Review Requests.md** and **Review.md**, remove the illustrative `model` rows to use the agent’s default, or replace them with model IDs your agent advertises.

```sh
export CONTRACTOR_ACP_CONNECTION='{"command":"my-acp-agent","args":[]}'
npx @p10i/contractor run './booking-review/Processors/Review Requests.md' \
  --sources '["booking-review/Notes.md"]' \
  --parameters '{"criteria":"Can the customer tell exactly when cancellation closes?"}'
```

Follow the work through three documents:

- [Review Requests](examples/review/Processors/Review%20Requests.md) captures the passage, logs a citation, and passes the passage and a quote-checking function to Review.
- [Review](examples/review/Contracts/Review.md) gives the agent a `checkQuote` callback. Its `submitReview` callback sends the finding to Record Finding, forwarding the original quote checker.
- [Record Finding](examples/review/Contracts/Record%20Finding.md) records the finding through a named Rundown command. If that command fails, the parent review cannot report success from that submission.

Only the fenced prompt is sent as instructions to the agent. Other paragraphs document the workflow for readers. **Session Configuration** on a contract call overrides the user’s `--settings`; the called contract’s own settings take precedence for its prompt. The optional **Tools** table declares external MCP servers using Streamable HTTP or stdio.

## Use a contract from JavaScript

When your application already has the passage, call `execute` directly. Function parameters are actual JavaScript functions: the agent supplies the quotation, and your application checks it against the original text.

```js
import { execute } from '@p10i/contractor';

const subject = 'Customers may cancel until noon.';
const result = await execute({
  definition: 'booking-review/Contracts/Review.md',
  parameters: {
    subject,
    criteria: 'Is the timezone clear?',
    checkQuote(quote) {
      if (!subject.includes(quote)) throw Error('Quote the passage exactly.');
    },
  },
});
console.log(result.status);
```

This uses the same host connection as the CLI. You can instead pass `{ connection: { command: 'my-acp-agent' } }` as the second argument. CLI and MCP callers cannot pass a function as JSON; they can run a processor that supplies one. Treat definitions and linked code as trusted executable files.

## Observability

Pass `observe(event)` in the second argument to `validate`, `match`, `run` or `execute`. The observer receives Rundown operation events for validation, matching, processors, actions, contracts and callbacks. Match events include locations but omit captures. Contracts carry revision identifiers; callbacks and actions identify their Markdown lines. Use `operationId` and `parentOperationId` to follow nested calls without an exporter.

Set `captureContent: true` to include ACP prompt and visible response text. When supplying an existing Rundown context or `observability`, configure observation there. A host-supplied `acp` adapter receives `{definition, revision}` as a fourth argument so it can identify the contract starting the worker.

## Rundown integration and development

The Contractor CLI selects its bundled [Rundown catalog](sources/commands.md). To include the same commands in an existing Rundown app, connect `npm:@p10i/contractor/commands`. To serve the Contractor tools to an MCP client over stdio, launch `npx @p10i/contractor --mcp`.

The [do-md templates](templates/) read definitions and generate JavaScript from validated data. The [Rundown modules](sources/modules/) resolve links, dispatch actions, and manage ACP sessions. From a source checkout, run `npm ci && npm run check` to validate the catalog and run the tests, including the two-session review with a local agent fixture.

For maintainers: a `v<version>` tag matching the manifest and lockfile triggers the [npm publish workflow](.github/workflows/publish.yml). Stable versions publish to `latest`; alpha and RC versions use their respective dist-tags.
