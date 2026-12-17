# Contractor

`@p10i/contractor` is a Rundown application and JavaScript library for Markdown processors and agent contracts. A processor finds passages and takes actions. A contract renders an agent prompt and completes through a named callback. See the [booking review example](examples/review/README.md) for both document formats.

## Commands

From your project directory, run `npx @p10i/contractor validate ./Contracts/Review.md`. The `contractor` executable selects its bundled Rundown catalog; document paths are relative to your working directory.

Every section of a processor or contract can have zero or more descriptive paragraphs, including **Session Configuration**, individual actions, callbacks, and local helpers. Ordinary Markdown and bold lead-ins such as **Note:** are fine. Only the fenced prompt becomes agent instructions. The labels **Contract:** and **Command:** introduce linked targets.

`validate` checks known argument types across calls and reports the source row when a binding is incompatible. Dynamic captures and value constraints are checked when used. A linked JS helper must define the named function at the top level of its fence (a function declaration or a variable initialized with a function or arrow). Session configuration on a target is valid only for a contract call.

The document grammar lives in the do-md readers [processor.md](templates/processor.md), [contract.md](templates/contract.md), and [target.md](templates/target.md). The last reader is shared by actions and callbacks. The [Rundown modules](sources/modules/) resolve those readers’ captures, validate linked definitions, run actions, and manage contract execution. The JavaScript entry point calls those same modules.

`validate` stops after reading the definition, checking its links and checking JavaScript syntax. `execute` uses the same reader and checks, then renders the validated data through the [JavaScript output template](templates/executable.js.template). Contractor loads the generated program in memory and supplies the invocation arguments when it runs. Nested contracts follow the same path; `run` also uses the output template for processor actions.

From this package directory, install with `npm ci` (Node 22.15 or later). Rundown discovers [the catalog](sources/commands.md) from `package.json`:

```sh
npm exec -- rundown validate 'examples/review/Processors/Review Requests.md'
npm exec -- rundown match 'examples/review/Processors/Review Requests.md' --sources '["examples/review/Notes.md"]'
```

| Command | Inputs | Result |
| --- | --- | --- |
| `validate` | `definition` | `{valid, diagnostics}`. Each diagnostic identifies a file, line, and problem. Checks linked contracts and directly named catalog commands without running their handlers. |
| `match` | Processor `definition`, `sources` | `{matches}`. Each match includes path, start and end offsets, line, column, and named captures. An empty list is a successful dry run. |
| `run` | Processor `definition`, `sources`, optional `parameters` and `settings` | `{status:"completed"}` after executing the actions in order for every match. Errors identify the failing action and source; previous effects are not replayed. |
| `execute` | Contract `definition`, optional `parameters` and `settings` | `{status:"completed"}` when the terminal callback succeeds; `{status:"no-result"}` when the agent finishes without it. Execution errors use Rundown's normal error channel. |

`run` reads its own source files. A `match` report is not an input to `run`. The parameter values passed to a command are named arguments, not reports of business data.

The same catalog is available to other Rundown projects as `npm:@p10i/contractor/commands`. Use `rundown --mcp` to serve a registered catalog over stdio. Contractor definitions and their linked code are trusted executable documents: grant catalog access only to callers trusted to select and execute those files. Captures and callback arguments are values, not executable document definitions.

## Running with an agent

For CLI or MCP execution, set `CONTRACTOR_ACP_CONNECTION` in the **host process environment** to a JSON Rundown ACP connection, for example `{"command":"my-acp-agent","args":[]}`. Use an actual installed ACP agent and replace the example model IDs with advertised IDs (or omit those model rows). Then:

```sh
npm exec -- rundown run 'examples/review/Processors/Review Requests.md' --sources '["examples/review/Notes.md"]' --parameters '{"criteria":"Is the cancellation deadline clear?"}'
```

`--settings` supplies JSON session defaults. A call site can override them; the called contract’s own **Session Configuration** wins for its prompt. A resumed session ID is not inherited by a nested contract. Each call gets its own callbacks and terminal rule. An unsuccessful child cannot complete its parent. External MCP servers come from the optional **Tools** table; header and environment values may reference host environment variables with `${NAME}`.

## JavaScript

Import `validate`, `match`, `run`, or `execute` from `@p10i/contractor`. The first argument uses the command inputs above. The optional second argument supplies host capabilities such as `cwd`, `signal`, and the ACP `connection`. Inside a Rundown handler, pass its `context` to use the existing invocation scope.

```js
import { execute } from '@p10i/contractor';

const subject = 'Customers may cancel until noon.';
const result = await execute({
  definition: 'examples/review/Contracts/Review.md',
  parameters: {
    subject,
    criteria: 'Is the timezone clear?',
    checkQuote(quote) {
      if (!subject.includes(quote)) throw Error('Not an exact quotation');
    },
  },
}, { connection: { command: 'my-acp-agent' } });
```

A required `function` parameter must be a callable JavaScript value. CLI and MCP reject names or strings in its place. A processor may construct the function itself, as the review example does. The agent sees only the callback tools declared by its contract. Execution does not serialize the function or send it in the prompt.

Run `npm test` for the local end-to-end review, including a stdio ACP fixture and actual scoped MCP callbacks. No hosted model is needed.
## Publishing to npm

GitHub Actions checks pushes and pull requests on Linux and Windows using Node 22.15, 24, and 26. A pushed version tag runs the same checks before `.github/workflows/publish.yml` publishes `@p10i/contractor` with npm provenance.

Configure npm trusted publishing for **GitHub Actions**, owner `piontkovsk11andre1`, repository `contractor`, workflow filename `publish.yml`, with no environment name. The workflow uses GitHub OIDC. If npm requires an existing package to configure its trusted publisher, bootstrap the first public version under the `@p10i` scope and use the workflow for the next version.

To release, commit matching versions in `package.json` and `package-lock.json`, push that commit, then push its exact `v<version>` tag. For example, `v0.1.0` publishes on `latest`; `v0.1.0-alpha.1` and `v0.1.0-rc.1` publish on `alpha` and `rc` respectively. A GitHub Release is not required.
