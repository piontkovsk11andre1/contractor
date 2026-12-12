# Review a booking rule

Contractor exposes four operations:

| Operation | Purpose |
| --- | --- |
| `validate` | Check a processor or contract definition and report diagnostics without executing it. |
| `match` | Dry run: report where the processor’s pattern matches the source documents and what it captures. No actions run. |
| `run` | Read the source documents, apply the processor’s pattern, and run its actions in order for each match. Report execution status. |
| `execute` | Execute a contract directly with supplied arguments and report its execution status. |

In JavaScript handlers and argument mappings, use declared parameters by name. In `checkQuote(quote)`, `checkQuote` is the function passed to Review and `quote` is the text supplied by the agent. A callback parameter must not reuse a contract parameter’s name; reject such a definition before execution. An agent-facing tool name does not introduce a JavaScript variable.

A callback definition may start with descriptive paragraphs. Its **Parameter** table declares what the callback accepts; omit it if the callback takes no arguments. Each declared name is available directly in JavaScript and in argument mappings. For a callback that invokes a contract, put the **Contract:** link after the parameter table, then list the named arguments passed to that contract in an **Argument | Source** table.

Processors and Contracts report only execution status. The example records the citation and finding as effects of actions and callbacks.

The optional **Tools** section follows **Prompt**. Its table configures external MCP connections directly. `Server` supplies the ACP descriptor’s `name`; `Transport` and the JSON in `Connection` supply its other fields. No separate server registry is needed. Only the fenced do-md template becomes prompt text. Rundown adds `rundown_callbacks` automatically from **Callbacks**, so Record Finding needs no MCP table.

| Transport | Connection fields | ACP mapping |
| --- | --- | --- |
| `http` | `url`, `headers` (array of `{name,value}` pairs) | Set `type` to `http` for Streamable HTTP. |
| `stdio` | `command`, `args` (string array), `env` (array of `{name,value}` pairs) | Omit `type`; pass the command and argument array directly. |

Rows naming different tools on the same server produce one descriptor and must agree on its connection settings. `Tool` names the operation the prompt expects to use; ACP receives the server descriptor. For credentials, use host-resolved references such as `${GLOSSARY_TOKEN}` in header or environment values rather than storing a secret in the contract.

1. [Notes.md](Notes.md) contains the author's request for review.
2. The [Review Requests processor](Processors/Review%20Requests.md) logs a citation and invokes Review with the passage and the caller’s criterion: “Can a customer tell exactly when cancellation closes?”
3. The [Review contract](Contracts/Review.md) offers two callbacks. `checkQuote` succeeds for an exact quotation or reports an error to the agent so it can retry. `submitReview` forwards the submitted finding to [Record Finding](Contracts/Record%20Finding.md). The child logs it through its `record` callback; the parent receives the child’s execution status.

In processor **Actions** and contract **Callbacks** tables, each name links to its definition in the same document. Actions are listed in execution order. A `js` action’s definition contains its JavaScript body. A `contract` action’s definition gives the **Contract:** link relative to the processor file, followed by parameter mappings.

**Session Configuration** is resolved per option before each prompt. Start with the settings the user supplied when invoking Contractor. Apply the settings on the action or callback making this contract call. Finally, apply the called contract’s optional `## Session Configuration` at the bottom of its document. A later value overrides only the same option; omitted options keep their earlier values. If no layer selects a model, the ACP session keeps its current selection.

For example, suppose the user selects `example/general`. Review Requests asks for `example/reviewer` and a two-minute timeout. Review specifies `example/precise-reviewer` for its own prompt, so it uses that model and keeps the two-minute timeout. When Review calls Record Finding, the child starts from the user’s settings. The call sets a 30-second timeout and Record Finding has no override, so it uses `example/general` for 30 seconds. These model IDs are illustrative; use IDs advertised by the agent.

Each row passes a named option with a JSON value to Rundown. `model` selects an ACP session configuration option; `cwd` and `sessionId` specify the workspace and session to use. Rundown enforces `timeoutMs`. Reject unknown or duplicate options and invalid values before prompting. The host supplies the ACP connection. The called contract supplies its prompt, external MCP servers, and callback declarations.

**Function parameters** are ordinary invocation arguments. Review Requests maps `checkQuote` to a local JS function by linking its definition. Review passes the same function to Record Finding as `verifyCitation`, preserving the original match and source. Each contract uses its **Callbacks** section to expose the operation to its agent: the agent sends JSON such as `{"quote":"…"}`, the contract validates it, and its JS callback invokes the function. Checking a quote does not complete either run.

A contract that requires a `function` parameter must be called through the in-process JavaScript API with an actual function. Direct CLI and MCP calls fail input validation before an agent session starts: a function name, source string, or JSON object is not a function. The Review Requests processor itself needs only a string criterion, so a CLI or MCP caller can start the processor and let it supply the function internally.

Processor actions and contract callbacks share three target types: `js` executes an inline body, `contract` invokes another contract, and `command` invokes a named Rundown command with mapped arguments. A processor dispatches an action for a match; a contract dispatches a callback when the agent calls it. Here the `record` callback calls [record-finding](commands.md) with `finding`, so the agent need not repeat the text. A successful command completes this terminal callback; failure does not.
