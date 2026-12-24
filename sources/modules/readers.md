# Read a Contractor document

## Dependencies

| Source | Kind | Binding | Description |
| --- | --- | --- | --- |
| @p10i/do-md | javascript | documents | Native reader, source positions and template compiler. |
| node:fs/promises | javascript | fs | Load packaged templates and definition. |
| node:crypto | javascript | crypto | Identify the revision being read. |

## Method: read

Bind the document through its template. Resolve the action or callback index against the captured details in table order. Use slot positions to retain link destinations and report diagnostics in the original document.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| file | string | yes | | Definition path. |

### Returns

| Type | Description |
| --- | --- |
| object | Linked template captures and source locations. |

### Implementation

```js
const source = await fs.readFile(file,'utf8');
const doc = new documents.Reader(source,{file});
const processor = doc.fork().skipUntilHeading(h => h.level === 2 && h.text === 'Pattern');
const kind = processor ? 'processor' : 'contract';
await bind(doc,kind);
const locations = await fields(doc,file);
return describe(doc.context,kind,locations,file,crypto.createHash('sha256').update(source).digest('hex'));
```

## Method: grammar

Compile a packaged do-md reader with its original source URL for diagnostics.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| name | string | yes | | Reader name. |

### Returns

| Type | Description |
| --- | --- |
| object | Compiled template. |

### Implementation

```js
const url = new URL(`../../templates/${name}.md`,import.meta.url);
return documents.Template.compile((await fs.readFile(url,'utf8')).trimEnd(),{file:url.href});
```

## Method: bind

Apply the document and target templates to the same source. Optional prose excludes the structural labels that introduce a call.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| doc | object | yes | | Source reader. |
| kind | string | yes | | Contract or processor. |

### Returns

| Type | Description |
| --- | --- |
| void | The reader now owns all captures. |

### Implementation

```js
const [main, detail] = await Promise.all([grammar(kind),grammar('target')]);
function notes(reader) {
  reader.repeat(p => {
    p.allowNewlinesAndWhitespaces();
    if (/^\*\*(Contract|Command):\*\*/.test(p.remaining())) return false;
    p.paragraph().asArray('notes');
  });
}
function prose(reader) {
  notes(reader);
  reader.allowNewlinesAndWhitespaces();
}
main.execute(doc,doc.context,null,{
  prose,notes,
  detail(entry) {
    if (entry.fork().heading(3).value != null) detail.execute(entry,entry.context,null,{prose});
  }
});
if (doc.errors.length) throw doc.errors[0];
```

## Method: fields

Provide access to captured cells, code fences and original file positions by do-md slot name.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| doc | object | yes | | Bound reader. |
| file | string | yes | | Diagnostic path. |

### Returns

| Type | Description |
| --- | --- |
| object | Source-aware accessors. |

### Implementation

```js
function fail(message,line=doc.lineNumber) {throw Object.assign(Error(message),{file,line});}
const slots = new Map(doc.slotMap.map(s=>[s.key,s.sourceOffsetStart]));
const at = key => doc.fork().seek(slots.get(key));
const line = key => at(key).lineNumber;
function rows(value,key,columns) {
  if(!value) return [];
  const pos=at(key), start=pos.lineNumber;
  if(value.headers.join('|')!==columns.join('|'))fail(`Expected table: ${columns.join(' | ')}`,start);
  const nodes=pos.table().node.rows;
  return value.rows.map((cells,i)=>Object.fromEntries(columns.map((name,j)=>[name,{
    value:cells[j],link:nodes[i][j].children[0]?.url,line:start+i+2
  }])));
}
function code(block,key,language){
  if(block.language!==language)fail(`Expected ${language} code block`,line(key));
  return block.value;
}
return {rows,code,line,fail};
```

## Method: describe

Convert captured top-level fields into a document definition and link its ordered index.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| data | object | yes | | Template captures. |
| kind | string | yes | | Document kind. |
| locations | object | yes | | Slot accessors. |
| file | string | yes | | Definition file. |
| revision | string | yes | | Source revision. |

### Returns

| Type | Description |
| --- | --- |
| object | Definition ready for semantic validation. |

### Implementation

```js
const processor = kind === 'processor';
const {rows,code} = locations;
const config=['Option','Value (JSON)'];
const signature=['Type','Required','Description'];
const index=rows(data.index,'index',['Name','Type','Description',...(processor?[]:['Completes the run'])]);
const targets=await linkIndex(index,data.details,{file,processor,locations,config,signature});
return {
  kind,path:file,revision,targets,
  params:rows(data.params,'params',['Name',...signature]),
  settings:rows(data.settings,'settings',config),
  template:code(data.template,'template','do-md'),
  tools:rows(data.tools,'tools',['Server','Transport','Connection','Tool'])
};
```

## Method: linkIndex

Each definition must be referenced once. Actions execute in index order regardless of where their headings appear.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| index | array | yes | | Action or callback rows. |
| captures | array | yes | | Detail sections. |
| owner | object | yes | | Definition and source accessors. |

### Returns

| Type | Description |
| --- | --- |
| array | Ordered targets. |

### Implementation

```js
const {fail,line}=owner.locations;
const details=new Map();
for(const [i,d] of captures.entries()){
  const key=`details[${i}]`;
  if(details.has(d.name))fail(`Duplicate heading: ${d.name}`,line(`${key}.name`));
  details.set(d.name,{d,key});
}
const targets=[];
for(const row of index){
  const name=row.Name.value;
  if(row.Name.link!==`#${name.toLowerCase()}`||!details.has(name))fail(`Invalid or duplicate definition link: ${name}`,row.Name.line);
  targets.push(await target(row,details.get(name),owner));
  details.delete(name);
}
for(const [name,{key}] of details)fail(`Unlisted definition: ${name}`,line(`${key}.name`));
return targets;
```

## Method: target

Check one index row against its declared target type and preserve the call's argument sources.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| row | object | yes | | Index entry. |
| detail | object | yes | | Corresponding heading and captures. |
| owner | object | yes | | Definition and source accessors. |

### Returns

| Type | Description |
| --- | --- |
| object | Target with original locations. |

### Implementation

```js
  const {file,processor,config,signature,locations:{line,rows,code,fail}}=owner;
  const {d,key}=detail;
  const name=row.Name.value, type=row.Type.value, indexLine=row.Name.line;
  const item={name,type,file,indexLine,line:line(`${key}.name`),completes:row['Completes the run']?.value};
  if(processor&&d.local)fail('Actions cannot declare callback parameters',item.line);
  item.local=rows(d.local,`${key}.local`,['Parameter',...signature]);
  if(d.settings&&type!=='contract')fail('Session Configuration applies only to a contract call',d.settingsLine);
  if(type==='js'&&d.body&&!d.bindings&&!d.helpers.length){
    item.bodyLine=line(`${key}.body`);item.body=code(d.body,`${key}.body`,'js');
  }else if((type==='contract'&&d.contract)||(type==='command'&&d.catalog)){
    item.destination={url:(d.contract??d.catalog).url,name:d.command,line:line(`${key}.${type}`)};
    item.settings=rows(d.settings,`${key}.settings`,config);
    item.bindings=rows(d.bindings,`${key}.bindings`,['Argument','Source']);
    item.helpers=d.helpers.map((h,i)=>{
      const bodyKey=`${key}.helpers[${i}].body`;
      return {name:h.name,body:code(h.body,bodyKey,'js'),line:line(bodyKey)};
    });
  }else fail(`Expected ${type} definition for ${name}`,item.line);
  return item;
```
