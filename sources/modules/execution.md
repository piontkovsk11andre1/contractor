# Execution scope

## Dependencies

| Source | Kind | Binding | Description |
| --- | --- | --- | --- |
| @p10i/do-md | javascript | documents | Render prompt templates. |
| @p10i/rundown | javascript | rd | Invoke named commands. |
| @p10i/rundown/acp | javascript | agent | Run scoped ACP sessions. |

## Method: scope

Bind the host and user defaults once per invocation. An action and an agent callback dispatch through the same target rules. Each child contract creates a new callback scope and must complete before its parent callback succeeds.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| context | object | yes | | Rundown invocation. |
| defaults | object | yes | | Validated user session settings. |
| host | object | no | {} | Host integration options. |

### Returns

| Type | Description |
| --- | --- |
| object | Argument validation and scoped execution functions. |

### Implementation

```js
const state={context,defaults,host:host??{}};
const {Writer}=documents,{Runtime,loadCommands}=rd,{invokeAcp}=agent;

const validators = {
  string: (v) => typeof v === "string",
  "nonempty string": (v) => typeof v === "string" && v.length > 0,
  number: Number.isFinite,
  integer: Number.isSafeInteger,
  boolean: (v) => typeof v === "boolean",
  object: (v) => v !== null && typeof v === "object" && !Array.isArray(v),
  array: Array.isArray,
  function: (v) => typeof v === "function",
};
function argumentsFor(parameters, args) {
  if (!validators.object(args)) throw Error("Expected named arguments");
  for (const key of Object.keys(args))
    if (!parameters.some((p) => p.name === key))
      throw Error(`Unknown argument: ${key}`);
  for (const p of parameters) {
    if (!Object.hasOwn(args, p.name) || args[p.name] === undefined) {
      if (p.required)
        throw Error(`Missing required ${p.type} argument: ${p.name}`);
    } else if (!validators[p.type](args[p.name]))
      throw Error(`Expected ${p.type} for ${p.name}`);
  }
  return args;
}
function schema(params) {
  return {
    type: "object",
    properties: Object.fromEntries(
      params.map((p) => [
        p.name,
        {
          ...(p.type === "nonempty string"
            ? { type: "string", minLength: 1 }
            : { type: p.type }),
          description: p.description,
        },
      ]),
    ),
    required: params.filter((p) => p.required).map((p) => p.name),
    additionalProperties: false,
  };
}
function serverDescriptors(servers) {
  const expand = (p) => ({
    ...p,
    value: p.value.replace(/\$\{([A-Za-z_][\w]*)\}/g, (_, key) => {
      if (!Object.hasOwn(process.env, key))
        throw Error(`Missing host secret reference: ${key}`);
      return process.env[key];
    }),
  });
  return servers.map((s) =>
    s.type
      ? { ...s, headers: s.headers.map(expand) }
      : { ...s, env: s.env.map(expand) },
  );
}
async function command(target,args,signal) {
  const catalog = await loadCommands(target.destination.path);
  const runtime = new Runtime(catalog, {
    observability:state.context.observability,
    cwd: state.context.workdir,
    adapters: state.context.adapters,
  });
  try {
    return await runtime.invoke(target.destination.name, args, { signal });
  } finally {
    await runtime.close();
  }
}
async function executeContract(doc, args, override, signal, root) {
  return context.operation('contractor.contract',{definition:doc.path,revision:doc.revision},async()=>{
  argumentsFor(doc.params, args);
  const defaults = { ...state.defaults };
  if (!root) delete defaults.sessionId;
  const options = { ...defaults, ...override, ...doc.settings };
  const result=await (await program(doc)).execute(args, options, signal);
  context.observability.outcome(result.status);
  return result;
  });
}
async function prompt(doc,args,options,signal,callbacks,terminal) {
  const data = {
    args: Object.fromEntries(
      doc.params
        .filter((p) => p.type !== "function")
        .map((p) => [p.name, args[p.name]]),
    ),
  };
  const writer = new Writer(data);
  documents.Template.compile(doc.template,{file:doc.path}).execute(writer, writer.context, data);
  const connection =
    state.host.connection ??
    (process.env.CONTRACTOR_ACP_CONNECTION &&
      JSON.parse(process.env.CONTRACTOR_ACP_CONNECTION));
  if (!connection?.command)
    throw Error(
      "Configure a trusted ACP connection before executing a contract",
    );
  const result = await (state.host.acp ?? invokeAcp)(
    state.context,
    connection,
    {
      ...options,
      signal,
      prompt: writer.toMarkdown(),
      callbacks,
      terminal,
      mcpServers: serverDescriptors(doc.servers),
    },
    {definition:doc.path,revision:doc.revision},
  );
  return { status: result.status === "accepted" ? "completed" : "no-result" };
}
const generator=await rundown.loadModule('./generation.md');
const programs=new WeakMap();
function program(doc){
  if(!programs.has(doc)) programs.set(doc,generator.instantiate(doc,{
    bind(names,body,forward){
      return async (values,signal)=>{
        signal.throwIfAborted();
        const result=await body(...names.map(name=>values[name]));
        if(!forward)return result;
        signal.throwIfAborted();return forward(result,signal);
      };
    },
    async contract(index,args,signal){
      const t=doc.targets[index];
      const result=await executeContract(t.child,args,t.settings,signal,false);
      if(result.status!=='completed')throw Error(`${t.child.path}: ${result.status}`);
    },
    command:(index,args,signal)=>command(doc.targets[index],args,signal),
    callback(index,target,args,signal){
      const t=doc.targets[index],params=t.local;
      const fields={definition:doc.path,line:t.line,name:t.name,type:t.type,terminal:t.terminal};
      return {inputSchema:schema(params),handler:(payload,ctx)=>context.operation('contractor.callback',fields,async()=>{
        argumentsFor(params,payload);
        return await target({...args,...payload},ctx?.signal??signal)??null;
      })};
    },
    prompt:(...inputs)=>prompt(doc,...inputs)
  }));
  return programs.get(doc);
}
return {
  argumentsFor,
  execute:(doc,args)=>executeContract(doc,args,{},context.signal,true),
  program,
};
```
