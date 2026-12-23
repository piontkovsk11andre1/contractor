import { loadCommands, loadModule, Runtime } from "@p10i/rundown";

const catalogURL = new URL("./sources/commands.md", import.meta.url);
// The API keeps callable arguments in a closure. Only the public JSON command
// arguments pass through Rundown's CLI/MCP argument validation.
async function operate(name, input, host = {}) {
  const moduleName = {
    validate: "documents",
    match: "processors",
    run: "processors",
    execute: "contracts",
  }[name];
  const lib = await loadModule(
    new URL(`./sources/modules/${moduleName}.md`, import.meta.url),
  );
  const dispatch = (context) => lib[name](input, context, host);
  if (host.context) return dispatch(host.context);
  const catalog = await loadCommands(catalogURL),
    commands = new Map(catalog.commands);
  commands.set(name, {
    ...commands.get(name),
    handler: (_, context) => dispatch(context),
  });
  const { cwd, observability, observe, captureContent } = host;
  const runtime = new Runtime(
    { ...catalog, commands },
    { cwd, observability, observe, captureContent },
  );
  const { parameters, ...json } = input;
  try {
    return await runtime.invoke(name, json, { signal: host.signal });
  } finally {
    await runtime.close();
  }
}
export const validate = (input, host) => operate("validate", input, host);
export const match = (input, host) => operate("match", input, host);
export const run = (input, host) => operate("run", input, host);
export const execute = (input, host) => operate("execute", input, host);
