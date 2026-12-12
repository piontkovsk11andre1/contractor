# Contract execution

## Dependencies

| Source | Kind | Binding | Description |
| --- | --- | --- | --- |
| node:path | javascript | paths | Resolve the contract from the invocation directory. |

## Method: execute

Run one agent prompt with contract-scoped callbacks.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| input | object | yes | | Operation arguments. |
| context | object | yes | | Rundown invocation. |
| host | object | no | {} | In-process host options. |

### Returns

| Type | Description |
| --- | --- |
| object | Contract status. |

### Implementation

```js
const definitions=await rundown.loadModule('./documents.md');
const execution=await rundown.loadModule('./execution.md');
const doc=await definitions.load(paths.resolve(context.workdir,input.definition));
if(doc.kind!=='contract')throw Error(`Expected contract: ${doc.path}`);
const scope=await execution.scope(context,await definitions.settings(input.settings),host);
return scope.execute(doc,input.parameters??{});
```
