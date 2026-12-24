# Contract execution

## Dependencies

| Source | Kind | Binding | Description |
| --- | --- | --- | --- |
| ./generation.md | markdown | generator | Instantiate the output template. |
| ./arguments.md | markdown | inputs | Validate arguments and describe agent tools. |
| ./session.md | markdown | session | Render the prompt and invoke ACP. |
| @p10i/rundown | javascript | rd | Run command targets. |

## Method: scope

Create a fresh program cache for one invocation. Nested contracts share its host capabilities and defaults.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| context | object | yes | | Rundown invocation. |
| defaults | object | yes | | Validated user settings. |
| host | object | no | {} | Connection and adapter. |

### Returns

| Type | Description |
| --- | --- |
| object | Operations for the processor and direct contract entry points. |

### Implementation

```js
const state = {context, defaults, host: host ?? {}, programs: new WeakMap()};
return {
  argumentsFor: inputs.check,
  execute: (doc,args) => executeContract(state,doc,args,{},context.signal,true),
  program: doc => program(state,doc)
};
```

## Method: executeContract

Apply user defaults, caller options and contract settings in order. Only the root inherits a resumed session ID.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| state | object | yes | | Execution scope. |
| doc | object | yes | | Contract definition. |
| args | object | yes | | Named arguments. |
| override | object | yes | | Call-site settings. |
| signal | object | yes | | Cancellation. |
| root | boolean | no | false | Direct invocation. |

### Returns

| Type | Description |
| --- | --- |
| object | Completion status. |

### Implementation

```js
const {context} = state;
return context.operation('contractor.contract', {definition:doc.path, revision:doc.revision}, async () => {
  inputs.check(doc.params,args);
  const defaults = {...state.defaults};
  if (!root) delete defaults.sessionId;
  const options = {...defaults, ...override, ...doc.settings};
  const executable = await program(state,doc);
  const result = await executable.execute(args,options,signal);
  context.observability.outcome(result.status);
  return result;
});
```

## Method: program

Bind generated targets to the operations of this execution scope once per definition.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| state | object | yes | | Execution scope. |
| doc | object | yes | | Linked document. |

### Returns

| Type | Description |
| --- | --- |
| object | Executable program. |

### Implementation

```js
const {programs, context} = state;
if (!programs.has(doc)) {
  programs.set(doc, generator.instantiate(doc, {
    bind: inputs.bind,
    command: (index,args,signal) => command(context,doc.targets[index],args,signal),
    contract: (index,args,signal) => child(state,doc.targets[index],args,signal),
    callback: (index,...args) => inputs.callback(context,doc.targets[index],...args),
    prompt: (...args) => session.prompt(state,doc,...args)
  }));
}
return programs.get(doc);
```

## Method: child

Require successful child completion before accepting the parent callback.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| state | object | yes | | Execution scope. |
| target | object | yes | | Child contract and settings. |
| args | object | yes | | Mapped arguments. |
| signal | object | yes | | Cancellation. |

### Returns

| Type | Description |
| --- | --- |
| void | Child completed. |

### Implementation

```js
const result = await executeContract(state,target.child,args,target.settings,signal,false);
if (result.status !== 'completed') throw Error(`${target.child.path}: ${result.status}`);
```

## Method: command

Run the named command with the caller's tracing and adapters, then release its resources.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| context | object | yes | | Caller. |
| target | object | yes | | Linked command. |
| args | object | yes | | Mapped arguments. |
| signal | object | yes | | Cancellation. |

### Returns

| Type | Description |
| --- | --- |
| unknown | Command response. |

### Implementation

```js
const catalog = await rd.loadCommands(target.destination.path);
const runtime = new rd.Runtime(catalog, {
  observability:context.observability, cwd:context.workdir, adapters:context.adapters
});
try { return await runtime.invoke(target.destination.name,args,{signal}); }
finally { await runtime.close(); }
```
