# Read a Contractor document

## Dependencies

| Source | Kind | Binding | Description |
| --- | --- | --- | --- |
| @p10i/do-md | javascript | documents | Template compiler and Markdown reader. |
| node:fs/promises | javascript | fs | Load packaged grammars and source. |
| node:crypto | javascript | crypto | Identify the exact Markdown revision being read. |

## Method: read

Run the packaged reader for the document kind. Preserve links and source lines beside table values so the linker can distinguish function references from names. Prose is documentation; headings, tables, target links and fenced code are structural.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| file | string | yes | | Definition path. |

### Returns

| Type | Description |
| --- | --- |
| object | Template captures and document kind. |

### Implementation

```js
const source=await fs.readFile(file,'utf8');
const doc = new documents.Reader(source, {file});
const blocks = doc.parseDocument().children;
const text = n => n.value ?? n.children.map(text).join('');
const kind = blocks.some(b=>b.level===2 && text(b)==='Pattern') ? 'processor' : 'contract';
async function grammar(name) {
  const url=new URL(`../../templates/${name}.md`,import.meta.url);
  return documents.Template.compile((await fs.readFile(url,'utf8')).trimEnd(),{file:url.href});
}
const [main, detail] = await Promise.all([grammar(kind),grammar('target')]);
// Only target labels are grammar. Even a bold lead-in such as **Note:** is prose.
const label = n => n?.type==='paragraph' && n.children[0]?.type==='strong' && ['Contract:','Command:'].includes(text(n.children[0]));
const structural = blocks.filter(n=>['heading','table','code_block'].includes(n.type)||label(n));
let i=0, sourceError;
const peek=()=>structural[i];
function fail(message,line=peek()?.position.start.line??blocks.at(-1)?.position.end.line??1){sourceError=Object.assign(Error(message),{file,line});throw sourceError;}
function take(type){const n=peek();if(n?.type!==type)fail(`Expected ${type}`);doc.seek(n.position.start.offset);i++;return n;}
const reader={
  fail,
  line(){return peek()?.position.start.line;},
  atHeading(level,name){const n=peek();return n?.level===level && (!name||text(n)===name);},
  heading(level,name){if(!this.atHeading(level,name))fail(`Expected heading: ${name??level}`);take('heading');return doc.heading(level).value;},
  atTable(first){const n=peek();return n?.type==='table' && text(n.headers[0])===first;},
  table(...columns){
    if(peek()?.headers?.map(text).join('|')!==columns.join('|'))fail(`Expected table: ${columns.join(' | ')}`);
    const n=take('table'), rows=doc.table().value.rows;
    return rows.map((cells,j)=>Object.fromEntries(columns.map((key,k)=>[key,{value:cells[k],link:n.rows[j][k].children[0]?.url,line:n.position.start.line+j+2}])));
  },
  fence(language){if(peek()?.language!==language)fail(`Expected ${language} code block`);take('code_block');return doc.codeBlock().value.value;},
  targetLink(expected){
    const n=peek();if(!label(n)||text(n.children[0])!==expected)fail(`Expected ${expected} link`);
    const link=n.children.find(c=>c.type==='link'),name=n.children.find(c=>c.type==='code_span')?.value;
    if(!link || (expected==='Command:'&&!name))fail(`Invalid ${expected} target`);
    take('paragraph');return {url:link.url,name,line:n.position.start.line};
  },
  definitions(rows){
    const entries=new Map(rows.map(row=>[row.Name.value,row])), seen=new Map();
    if(entries.size!==rows.length)fail('Duplicate target name');
    while(this.atHeading(3)){
      const line=peek().position.start.line, name=this.heading(3), row=entries.get(name);
      if(!row||seen.has(name)||row.Name.link!==`#${name.toLowerCase()}`)fail(`Invalid definition link or duplicate heading: ${name}`,row?.Name.line??line);
      const type=row.Type.value;if(!['js','contract','command'].includes(type))fail(`Unknown target type: ${type}`,row.Type.line);
      const item={name,type,file,line,indexLine:row.Name.line,completes:row['Completes the run']?.value};
      detail.execute(doc,item,{type,callback:kind==='contract'},{reader});seen.set(name,item);
    }
    return rows.map(row=>seen.get(row.Name.value)??fail(`Missing definition: ${row.Name.value}`,row.Name.line));
  },
  end(){if(peek())fail(`Unexpected ${peek().type}`);}
};
const result={kind,path:file,revision:crypto.createHash('sha256').update(source).digest('hex')};
try{main.execute(doc,result,null,{reader});}catch(e){throw sourceError??e;}
return result;
```
