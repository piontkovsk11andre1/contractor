# Argument binding

## Method: check

Validate named arguments before dispatch. Function parameters are available only in memory.

### Options

| Option | Value |
| --- | --- |
| Execution | sync |

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| params | array | yes | | Expected parameters. |
| args | object | yes | | Named arguments. |

### Returns

| Type | Description |
| --- | --- |
| object | Checked arguments. |

### Implementation

```js
if (!accepts('object',args)) throw Error('Expected named arguments');
for (const name of Object.keys(args)) {
  if (!params.some(p=>p.name===name)) throw Error(`Unknown argument: ${name}`);
}
for (const {name,type,required} of params) {
  if (!Object.hasOwn(args,name) || args[name] === undefined) {
    if (required) throw Error(`Missing required ${type} argument: ${name}`);
  } else if (!accepts(type,args[name])) throw Error(`Expected ${type} for ${name}`);
}
return args;
```

## Method: accepts

Test the actual value without coercion.

### Options

| Option | Value |
| --- | --- |
| Execution | sync |

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| type | string | yes | | Declared type. |
| value | unknown | yes | | Actual argument. |

### Returns

| Type | Description |
| --- | --- |
| boolean | Whether the argument matches. |

### Implementation

```js
switch (type) {
  case 'integer': return Number.isSafeInteger(value);
  case 'number': return Number.isFinite(value);
  case 'array': return Array.isArray(value);
  case 'object': return value !== null && typeof value === 'object' && !Array.isArray(value);
  case 'nonempty string': return typeof value === 'string' && value.length > 0;
  default: return typeof value === type;
}
```

## Method: bind

Supply each declared name as a JavaScript argument. A linked target consumes the mapped values after cancellation is checked again.

### Options

| Option | Value |
| --- | --- |
| Execution | sync |

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| names | array | yes | | Lexical scope. |
| body | function | yes | | Generated handler. |
| forward | function | no | | Linked target. |

### Returns

| Type | Description |
| --- | --- |
| function | Handler for one action or callback. |

### Implementation

```js
return async (values,signal) => {
  signal.throwIfAborted();
  const result = await body(...names.map(name=>values[name]));
  if (!forward) return result;
  signal.throwIfAborted();
  return forward(result,signal);
};
```

## Method: callback

Keep the contract's arguments private. Expose only the callback parameters as a tool schema.

### Options

| Option | Value |
| --- | --- |
| Execution | sync |

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| context | object | yes | | Rundown invocation. |
| item | object | yes | | Callback declaration. |
| target | function | yes | | Generated handler. |
| args | object | yes | | Contract arguments. |
| signal | object | yes | | Parent cancellation. |

### Returns

| Type | Description |
| --- | --- |
| object | MCP definition. |

### Implementation

```js
const fields = {definition:item.file,line:item.line,name:item.name,type:item.type,terminal:item.terminal};
const properties = Object.fromEntries(item.local.map(p => [p.name, {
  ...(p.type === 'nonempty string' ? {type:'string',minLength:1} : {type:p.type}),
  description:p.description
}]));
const required = item.local.filter(p=>p.required).map(p=>p.name);
return {
  inputSchema:{type:'object',properties,required,additionalProperties:false},
  handler:(payload,ctx)=>context.operation('contractor.callback',fields,async()=>{
    check(item.local,payload);
    return await target({...args,...payload},ctx?.signal??signal) ?? null;
  })
};
```
