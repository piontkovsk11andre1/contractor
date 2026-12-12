# Contractor

## Command: validate

Validate a trusted processor or contract and its linked definitions.

### Parameters

| Name | Type | Required | Default | CLI | Description |
| --- | --- | --- | --- | --- | --- |
| definition | string | yes | | 1 | Markdown definition path. |

### Returns

| Type | Description |
| --- | --- |
| object | Validation report and diagnostics. |

### Handler

```js
const lib = await rundown.loadModule('./modules/documents.md');
return lib.validate(args, context);
```

## Command: match

Report passages matched by a processor without taking actions.

### Parameters

| Name | Type | Required | Default | CLI | Description |
| --- | --- | --- | --- | --- | --- |
| definition | string | yes | | 1 | Processor path. |
| sources | array | yes | | --sources | Source document paths. |

### Returns

| Type | Description |
| --- | --- |
| object | Match report with locations and captures. |

### Handler

```js
const lib = await rundown.loadModule('./modules/processors.md');
return lib.match(args, context);
```

## Command: run

Apply a processor to source documents and run its actions.

### Parameters

| Name | Type | Required | Default | CLI | Description |
| --- | --- | --- | --- | --- | --- |
| definition | string | yes | | 1 | Processor path. |
| sources | array | yes | | --sources | Source document paths. |
| parameters | object | no | {} | --parameters | Processor arguments. |
| settings | object | no | {} | --settings | Session defaults. |

### Returns

| Type | Description |
| --- | --- |
| object | Execution status. |

### Handler

```js
const lib = await rundown.loadModule('./modules/processors.md');
return lib.run(args, context);
```

## Command: execute

Execute a contract with supplied arguments.

### Parameters

| Name | Type | Required | Default | CLI | Description |
| --- | --- | --- | --- | --- | --- |
| definition | string | yes | | 1 | Contract path. |
| parameters | object | no | {} | --parameters | Contract arguments. |
| settings | object | no | {} | --settings | Session defaults. |

### Returns

| Type | Description |
| --- | --- |
| object | Execution status. |

### Handler

```js
const lib = await rundown.loadModule('./modules/contracts.md');
return lib.execute(args, context);
```
