# External tool connections

## Method: servers

Build one ACP descriptor per named server. Repeated tools may share a server only when their connection settings agree.

### Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| rows | array | yes | | Tool rows captured by the contract template. |

### Returns

| Type | Description |
| --- | --- |
| array | ACP server descriptors. |

### Implementation

```js
const result=new Map();
const pairs=v=>Array.isArray(v)&&v.every(p=>p&&typeof p.name==='string'&&typeof p.value==='string');
for(const row of rows){
  try {
  const name=row.Server.value,type=row.Transport.value,conn=JSON.parse(row.Connection.value);
  if(!['http','stdio'].includes(type))throw Error(`Unsupported MCP transport: ${type}. Expected http or stdio.`);
  if(!name||name==='rundown_callbacks'||!row.Tool.value)throw Error('Invalid MCP server or tool');
  let server;
  if(type==='stdio'){
    if(!conn.command||typeof conn.command!=='string'||!Array.isArray(conn.args)||!conn.args.every(a=>typeof a==='string')||!pairs(conn.env))throw Error('Invalid stdio MCP connection');
    server={name,command:conn.command,args:conn.args,env:conn.env};
  }else{
    if(!['http:','https:'].includes(new URL(conn.url).protocol)||!pairs(conn.headers))throw Error('Invalid HTTP MCP connection');
    server={name,type,url:conn.url,headers:conn.headers};
  }
  if(result.has(name)&&JSON.stringify(result.get(name))!==JSON.stringify(server))throw Error(`Conflicting connections for ${name}`);
  result.set(name,server);
  }catch(e){e.line=row.Server.line;throw e;}
}return [...result.values()];
```
