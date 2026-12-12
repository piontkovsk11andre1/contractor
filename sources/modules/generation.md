# JavaScript generation

## Dependencies

| Source | Kind | Binding | Description |
| --- | --- | --- | --- |
| @p10i/do-md | javascript | documents | Render the JavaScript output template. |
| node:fs/promises | javascript | fs | Read the packaged output template. |
| node:vm | javascript | vm | Load generated source with its runtime binding. |

## Method: render

Produce executable JavaScript from a checked definition. Invocation arguments, callbacks supplied by the caller, and host credentials are runtime values and are never inputs to this writer.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| definition | object | yes | | Linked definition from the document reader. |

### Returns

| Type | Description |
| --- | --- |
| string | JavaScript function body. |

### Implementation

```js
const url = new URL('../../templates/executable.js.template', import.meta.url);
const template = documents.Template.compile(await fs.readFile(url, 'utf8'), {file:url.href});
const writer = new documents.Writer();
template.execute(writer, writer.context, definition);
return writer.toMarkdown();
```

## Method: instantiate

Load the generated program in memory for this execution scope.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| definition | object | yes | | Checked contract or processor. |
| runtime | object | yes | | Host operations available to the generated program. |

### Returns

| Type | Description |
| --- | --- |
| object | Bound program. |

### Implementation

```js
const source = await render(definition);
return vm.compileFunction(source, ['runtime'], {filename:definition.path + '.generated.js'})(runtime);
```
