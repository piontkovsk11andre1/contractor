# Document validation

## Dependencies

| Source | Kind | Binding | Description |
| --- | --- | --- | --- |
| node:path | javascript | paths | Resolve linked documents. |
| node:url | javascript | urls | Locate command catalogs. |
| node:fs/promises | javascript | fs | Read linked documents. |
| @p10i/do-md | javascript | documents | Compile the captured pattern or prompt. |
| @p10i/rundown | javascript | rd | Inspect command definitions without invoking them. |
| acorn | javascript | javascript | Check the syntax of trusted JavaScript fragments without executing them. |

## Method: validate

Check a document and its linked targets without executing actions.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| input | object | yes | | Operation arguments. |
| context | object | yes | | Rundown invocation. |

### Returns

| Type | Description |
| --- | --- |
| object | Validation report. |

### Implementation

```js
const file=paths.resolve(context.workdir,input.definition);
return context.operation('contractor.validate',{definition:file},async()=>{
  try {
    const doc=await load(file);
    context.observe('contractor.validation',{kind:doc.kind,revision:doc.revision,diagnosticCount:0});
    return {valid:true,diagnostics:[]};
  }catch(e){
    context.observability.outcome('invalid');
    context.observe('contractor.validation',{diagnosticCount:1,line:e.line??1});
    return {valid:false,diagnostics:[{file:e.file??file,line:e.line??1,message:e.message}]};
  }
});
```

## Method: settings

Validate options before applying them to a session.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| values | object | no | {} | Local settings. |

### Returns

| Type | Description |
| --- | --- |
| object | Checked values. |

### Implementation

```js
values ??= {};
if(typeof values!=='object'||Array.isArray(values))throw Error('Expected session settings object');
for(const [k,v] of Object.entries(values)){
  if(!['model','cwd','timeoutMs','sessionId'].includes(k))throw Error(`Unknown session option: ${k}`);
  if(k==='timeoutMs'? !Number.isSafeInteger(v)||v<=0 : typeof v!=='string'||!v.trim()||(k==='cwd'&&!paths.isAbsolute(v)))throw Error(`Invalid session option: ${k}`);
}
return values;
```

## Method: load

Link template captures into validated data for the output template. Check JavaScript syntax and recursively check each target's declared parameters before accepting its argument mappings.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| file | string | yes | | Definition path. |
| ancestors | array | no | [] | Definitions on this resolution path. |

### Returns

| Type | Description |
| --- | --- |
| object | Checked and linked definition. |

### Implementation

```js
const location={file,line:1};
try {
  location.file=await fs.realpath(file);
  ancestors??=[];
  if(ancestors.includes(location.file))throw Error(`Contract cycle: ${[...ancestors,location.file].join(' -> ')}`);
  const readers=await rundown.loadModule('./readers.md');
  const doc=await readers.read(location.file);
  const rules=await validation(location);
  await prepare(doc,rules);
  for(const target of doc.targets)await link(doc,target,[...ancestors,doc.path],rules);
  if(doc.kind==='contract'&&doc.targets.filter(t=>t.terminal).length!==1)throw Error('Expected exactly one completing callback');
  return doc;
}catch(e){e.file??=location.file;e.line??=location.line;throw e;}
```

## Method: validation

Bind syntax checks to the current source location. Parse JavaScript without evaluating it.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| location | object | yes | | Diagnostic cursor. |

### Returns

| Type | Description |
| --- | --- |
| object | Reusable rules for this document. |

### Implementation

```js
  function syntax(names,body){
    const source=`async function handler(${names.join(',')}){\n"use strict";\n${body}\n}`;
    const tree=javascript.parse(source,{ecmaVersion:'latest'});
    if(tree.body.length!==1||tree.body[0].end!==source.length)throw Error('Invalid handler body');
    return tree.body[0].body.body;
  }
  function unique(names){if(new Set(names).size!==names.length)throw Error('Duplicate parameter, binding, or target name');}
  function id(n){if(!/^[A-Za-z_$][\w$]*$/.test(n)||['source','match','constructor','prototype','__proto__','arguments','eval'].includes(n))throw Error(`Invalid or reserved name: ${n}`);syntax([n],'');return n;}
  function yes(v){if(!/^(yes|no)$/i.test(v))throw Error('Expected Yes or No');return v.toLowerCase()==='yes';}
return {location,syntax,unique,id,yes};
```

## Method: parameters

Validate a signature. Only callers can supply functions; agent tool parameters must be serializable.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| rows | array | yes | | Parameter declarations. |
| key | string | yes | | Name column. |
| rules | object | yes | | Document checks. |

### Returns

| Type | Description |
| --- | --- |
| array | Normalized signature. |

### Implementation

```js
const {id,yes,location}=rules;
return rows.map(r=>{
    location.line=r[key].line;
    const type=r.Type.value;
    if(!['string','nonempty string','boolean','object','array','number','integer','function'].includes(type)||(key==='Parameter'&&type==='function'))throw Error(`Unsupported parameter type: ${type}`);
    return {name:id(r[key].value),type,required:yes(r.Required.value),description:r.Description.value};
  });
```

## Method: config

Parse and validate options at their declaration lines.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| rows | array | yes | | Session options. |
| location | object | yes | | Diagnostic cursor. |

### Returns

| Type | Description |
| --- | --- |
| object | Checked defaults. |

### Implementation

```js
    const result=Object.create(null);
    for(const row of rows){
      location.line=row.Option.line;const key=row.Option.value;
      if(Object.hasOwn(result,key))throw Error(`Duplicate session option: ${key}`);
      Object.assign(result,await settings({[key]:JSON.parse(row['Value (JSON)'].value)}));
    }return result;
```

## Method: prepare

Resolve the document's signature, content template and external tools before linking targets.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| doc | object | yes | | Captured definition. |
| rules | object | yes | | Document checks. |

### Returns

| Type | Description |
| --- | --- |
| void | Prepared in place. |

### Implementation

```js
  doc.params=await parameters(doc.params,'Name',rules);
  rules.unique(doc.params.map(p=>p.name));
  doc.settings=await config(doc.settings,rules.location);
  documents.Template.compile(doc.template,{file:doc.path});
  const toolModule=await rundown.loadModule('./tools.md');doc.servers=await toolModule.servers(doc.tools??[]);
```

## Method: link

Build the lexical scope of an action or callback, then check the implementation or linked invocation.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| doc | object | yes | | Owner. |
| t | object | yes | | Target to link. |
| chain | array | yes | | Active definition path. |
| rules | object | yes | | Document checks. |

### Returns

| Type | Description |
| --- | --- |
| void | Linked in place. |

### Implementation

```js
    const {location,id,yes,syntax,unique}=rules;
    const processor=doc.kind==='processor';
    location.line=t.indexLine;id(t.name);t.terminal=!processor&&yes(t.completes);
    t.local=await parameters(t.local,'Parameter',rules);
    t.scope=[...doc.params,...t.local].map(p=>p.name);unique(t.scope);
    if(processor)t.scope.push('match','source');
    if(t.type==='js'){location.line=t.bodyLine;syntax(t.scope,t.body);return;}
    t.settings=await config(t.settings,location);
    location.line=t.destination.line;
    t.destination.path=paths.resolve(paths.dirname(doc.path),decodeURIComponent(t.destination.url));
    unique(t.helpers.map(h=>h.name));
    t.bindings=await bindings(doc,t,rules);
    location.line=t.destination.line;
    const expected=await signature(t,chain);
    await checkArguments(t,expected,location);
```

## Method: bindings

Resolve named arguments and verify linked helpers declare the function named in the mapping.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| doc | object | yes | | Owner. |
| t | object | yes | | Target. |
| rules | object | yes | | Document checks. |

### Returns

| Type | Description |
| --- | --- |
| array | Bound argument sources. |

### Implementation

```js
    const {location,id,syntax}=rules, processor=doc.kind==='processor';
    return t.bindings.map(r=>{
      location.line=r.Argument.line;const key=r.Argument.value,{value,link}=r.Source;
      if(link){
        const helper=t.helpers.find(h=>h.name===value);id(value);
        if(!helper||link!==`#${value.toLowerCase()}`)throw Error(`Invalid local function link: ${link}`);
        location.line=helper.line;const statements=syntax(t.scope,helper.body);
        const declares=statements.some(n=>n.type==='FunctionDeclaration'&&n.id.name===value || n.type==='VariableDeclaration'&&n.declarations.some(d=>d.id.name===value&&['ArrowFunctionExpression','FunctionExpression'].includes(d.init?.type)));
        if(!declares)throw Error(`Expected helper to define function ${value}`);
        return {key,helper,type:'function',line:r.Argument.line};
      }
      if(!t.scope.includes(value)&&!(processor&&/^(match|source)\.[A-Za-z_$][\w$]*$/.test(value)))throw Error(`Unknown argument source: ${value}`);
      const type=[...doc.params,...t.local].find(p=>p.name===value)?.type ?? ({source:'object',match:'object','source.path':'string','source.start':'integer','source.end':'integer','source.line':'integer','source.column':'integer'})[value];
      return {key,value,type,line:r.Argument.line};
    });
```

## Method: signature

Read a nested contract or catalog declaration without executing it.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| t | object | yes | | Resolved target. |
| chain | array | yes | | Active definition path. |

### Returns

| Type | Description |
| --- | --- |
| array | Expected parameters. |

### Implementation

```js
    let expected;
    if(t.type==='contract'){
      t.child=await load(t.destination.path,chain);if(t.child.kind!=='contract')throw Error('Contract target is a processor');expected=t.child.params;
    } else {
      const catalog=rd.parseDocument(await fs.readFile(t.destination.path,'utf8'),urls.pathToFileURL(t.destination.path).href,'commands');
      const command=catalog.members.find(m=>m.name===t.destination.name);if(!command)throw Error(`Unknown command: ${t.destination.name}`);expected=command.parameters;
    }
    return expected;
```

## Method: checkArguments

Reject duplicate, unknown, missing or incompatible arguments before prompting an agent.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| t | object | yes | | Bound target. |
| expected | array | yes | | Callee signature. |
| location | object | yes | | Diagnostic cursor. |

### Returns

| Type | Description |
| --- | --- |
| void | Valid argument mapping. |

### Implementation

```js
    const keys=[];
    for(const binding of t.bindings){
      location.line=binding.line;const {key,type}=binding,p=expected.find(p=>p.name===key);
      if(!p)throw Error(`Unknown target argument: ${key}`);
      if(keys.includes(key))throw Error(`Duplicate argument: ${key}`);keys.push(key);
      // Refinements such as nonempty strings can still pass a runtime check.
      const family=t=>({'nonempty string':'string',integer:'number',path:'string'})[t]??t;
      if(type&&['string','number','object','array','boolean','function'].includes(family(p.type))&&family(type)!==family(p.type))throw Error(`Argument ${key} expects ${p.type}, but its source has type ${type}`);
    }
    location.line=t.destination.line;
    for(const p of expected)if(p.required&&!p.hasDefault&&!keys.includes(p.name))throw Error(`Missing mapping: ${p.name}`);
```
