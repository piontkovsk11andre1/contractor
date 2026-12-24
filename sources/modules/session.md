# Agent sessions

## Dependencies

| Source | Kind | Binding | Description |
| --- | --- | --- | --- |
| @p10i/do-md | javascript | documents | Render a prompt. |
| @p10i/rundown/acp | javascript | agent | Invoke an ACP worker. |

## Method: prompt

Only a successful submission to the declared terminal callback completes a contract.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| state | object | yes | | Execution scope. |
| doc | object | yes | | Linked definition. |
| args | object | yes | | Named arguments. |
| options | object | yes | | Effective settings. |
| signal | object | yes | | Cancellation. |
| callbacks | object | yes | | Bound callbacks. |
| terminal | string | yes | | Completion callback. |

### Returns

| Type | Description |
| --- | --- |
| object | Contract status. |

### Implementation

```js
const connection = state.host.connection ?? JSON.parse(process.env.CONTRACTOR_ACP_CONNECTION ?? 'null');
if (!connection?.command) throw Error('Configure a trusted ACP connection before executing a contract');
const invoke = state.host.acp ?? agent.invokeAcp;
const result = await invoke(state.context, connection, {
  ...options, signal, callbacks, terminal,
  prompt: await render(doc,args),
  mcpServers: await servers(doc.servers)
}, {definition:doc.path, revision:doc.revision});
return {status:result.status === 'accepted' ? 'completed' : 'no-result'};
```

## Method: render

Only data values enter the prompt. Callable parameters remain in the callback scope.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| doc | object | yes | | Contract definition. |
| args | object | yes | | Invocation arguments. |

### Returns

| Type | Description |
| --- | --- |
| string | Prompt text. |

### Implementation

```js
const values = doc.params.filter(p=>p.type!=='function').map(p=>[p.name,args[p.name]]);
const data = {args:Object.fromEntries(values)};
const writer = new documents.Writer(data);
documents.Template.compile(doc.template,{file:doc.path}).execute(writer,writer.context,data);
return writer.toMarkdown();
```

## Method: servers

Resolve credentials only while preparing the session.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| descriptors | array | yes | | Configured servers. |

### Returns

| Type | Description |
| --- | --- |
| array | Session-specific descriptors. |

### Implementation

```js
const expand = p => ({...p,value:p.value.replace(/\$\{([A-Za-z_][\w]*)\}/g,(_,key)=>{
  if (!Object.hasOwn(process.env,key)) throw Error(`Missing host secret reference: ${key}`);
  return process.env[key];
})});
return descriptors.map(s=>s.type ? {...s,headers:s.headers.map(expand)} : {...s,env:s.env.map(expand)});
```
