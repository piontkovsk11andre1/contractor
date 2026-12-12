# Processor operations

## Dependencies

| Source | Kind | Binding | Description |
| --- | --- | --- | --- |
| node:path | javascript | paths | Resolve input paths. |
| node:fs/promises | javascript | fs | Read a source document. |
| @p10i/do-md | javascript | documents | Apply a query pattern. |

## Method: match

Report matches without dispatching processor actions.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| input | object | yes | | Operation arguments. |
| context | object | yes | | Rundown invocation. |

### Returns

| Type | Description |
| --- | --- |
| object | Match report. |

### Implementation

```js
const processor = await open(input,context);
const matches=[];
for await(const passage of processor.passages()) matches.push(passage);
return {matches};
```

## Method: run

Apply actions in table order to each matching passage.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| input | object | yes | | Operation arguments. |
| context | object | yes | | Rundown invocation. |
| host | object | no | {} | In-process host options. |

### Returns

| Type | Description |
| --- | --- |
| object | Processor status. |

### Implementation

```js
const processor=await open(input,context);
const definitions=await rundown.loadModule('./documents.md');
const execution=await rundown.loadModule('./execution.md');
const scope=await execution.scope(context,await definitions.settings(input.settings),host);
const args=scope.argumentsFor(processor.doc.params,input.parameters??{});
const program=await scope.program(processor.doc);
for await(const {captures,...source} of processor.passages()){
  for(const [index,target] of processor.doc.targets.entries()){
    try{await program.targets[index]({...args,match:captures,source},context.signal);}
    catch(e){throw Error(`${source.path}:${source.line}: action ${target.name}: ${e.message}`,{cause:e});}
  }
}
return {status:'completed'};
```

## Method: open

Open a processor and iterate its source documents in caller order. The same pattern yields reports for dry runs and passages for action dispatch.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| input | object | yes | | Processor and source paths. |
| context | object | yes | | Rundown invocation. |

### Returns

| Type | Description |
| --- | --- |
| object | Definition and lazy passage iterator. |

### Implementation

```js
const definitions=await rundown.loadModule('./documents.md');
const doc=await definitions.load(paths.resolve(context.workdir,input.definition));
if(doc.kind!=='processor')throw Error(`Expected processor: ${doc.path}`);
if(!Array.isArray(input.sources)||!input.sources.every(f=>typeof f==='string'&&f.length))throw Error('Expected an array of source paths');
async function* passages(){
  for(const file of input.sources){
    context.signal.throwIfAborted();
    const path=paths.resolve(context.workdir,file),content=await fs.readFile(path,'utf8');
    const result=await documents.query({io:new documents.Virtual({source:content,pattern:doc.template}),file:'source',template:'pattern',all:true});
    if(!result.ok&&result.exitCode!==2)throw Error(result.errors.map(e=>e.message).join('; '));
    for(const {start,end,context:captures} of result.context.matches){
      const prefix=content.slice(0,start);yield {path,start,end,line:prefix.split('\n').length,column:start-prefix.lastIndexOf('\n'),captures};
    }
  }
}
return {doc,passages};
```
