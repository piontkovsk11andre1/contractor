import test from "node:test";
import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadCommands, Runtime } from "@p10i/rundown";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { validate, match, run, execute } from "../index.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const processor = "examples/review/Processors/Review Requests.md",
  contract = "examples/review/Contracts/Review.md";
const record = "examples/review/Contracts/Record Finding.md",
  notes = "examples/review/Notes.md";
const connection = {
  command: process.execPath,
  args: [fileURLToPath(new URL("./fixtures/reviewer.mjs", import.meta.url))],
};

test("validate linked definitions and report a source diagnostic for a bad binding", async (t) => {
  assert.deepEqual(await validate({ definition: processor }), {
    valid: true,
    diagnostics: [],
  });
  const dir = await mkdtemp(join(tmpdir(), "contractor-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, "bad.md");
  await writeFile(
    path,
    (await readFile(record, "utf8")).replace(
      "| `finding` | `finding` |",
      "| `finding` | `notDeclared` |",
    ),
  );
  const r = await validate({ definition: path });
  assert.equal(r.valid, false);
  assert.equal(r.diagnostics[0].file, await realpath(path));
  assert.match(r.diagnostics[0].message, /Unknown argument source/);
});
test("match is standalone; no matches and multiple occurrences have independent reports", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "contractor-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, "notes.md");
  await writeFile(path, "# Other notes");
  assert.deepEqual(await match({ definition: processor, sources: [path] }), {
    matches: [],
  });
  await writeFile(
    path,
    "## Review request\n\nFirst.\n\n## Review request\n\nSecond.\n",
  );
  const r = await match({ definition: processor, sources: [path] });
  assert.deepEqual(
    r.matches.map((m) => [m.line, m.captures.passage]),
    [
      [1, "First."],
      [5, "Second."],
    ],
  );
});
test('validate points to the offending binding, helper, setting or command heading', async t=>{
  const dir=await mkdtemp(join(tmpdir(),'contractor-links-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  await cp('examples/review',dir,{recursive:true});
  for(const [file,old,replacement,marker,pattern] of [
    [contract,'| `verifyCitation` | `checkQuote` |','| `verifyCitation` | `subject` |','| `verifyCitation` | `subject`',/expects function.*string/],
    [contract,'| `timeoutMs` | `30000` |','| `timeoutMs` | `false` |','| `timeoutMs`',/Invalid session option/],
    [processor,'function checkQuote(quote)','function other(quote)','```js\nfunction other',/define function checkQuote/],
    [record,'| `finding` | `finding` |','| `finding` | `finding` |\n\n#### Session Configuration\n\n| Option | Value (JSON) |\n| --- | --- |\n| `timeoutMs` | `2000` |','#### Session Configuration',/only to a contract call/],
  ]){
    const path=join(dir,file.slice('examples/review/'.length));
    const original=await readFile(file,'utf8'),changed=original.replace(old,replacement);
    const lines=changed.replaceAll('\r\n','\n');
    assert.ok(lines.includes(marker));await writeFile(path,changed);
    const result=await validate({definition:path});const [error]=result.diagnostics;
    assert.equal(result.valid,false);assert.match(error.message,pattern);assert.equal(error.file,await realpath(path));
    assert.equal(error.line,lines.slice(0,lines.indexOf(marker)).split('\n').length);
    await writeFile(path,original);
  }
});
test('all review headings accept optional documentation, without changing matching or prompts',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'contractor-prose-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  await cp('examples/review',dir,{recursive:true});
  const path=file=>join(dir,file.slice('examples/review/'.length));
  for(const file of [processor,contract,record]){
    await writeFile(path(file),(await readFile(file,'utf8')).replace(/^(#{1,4} .+)$/gm,'$1\n\n**Author note:** Optional explanation.\n\nAnother paragraph.'));
  }
  assert.deepEqual(await validate({definition:path(processor)}),{valid:true,diagnostics:[]});
  assert.deepEqual(await match({definition:path(processor),sources:[notes]}),await match({definition:processor,sources:[notes]}));
  const prompts=[];
  for(const definition of [contract,path(contract)])await execute({definition,parameters:{subject:'Text',criteria:'Clear?',checkQuote(){}}},{connection,acp:async(_,__,call)=>{prompts.push(call.prompt);return {status:'no-result'};}});
  assert.equal(prompts[0],prompts[1]);
});
test("validation checks handler syntax without running it; execution passes the original argument to generated code", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'contractor-'));
  t.after(() => rm(dir, {recursive:true, force:true}));
  const path = join(dir, 'deliver.md');
  const definition = [
    '# Deliver', '## Parameters', '| Name | Type | Required | Description |\n| --- | --- | --- | --- |\n| deliver | function | yes | Receive text. |',
    '## Prompt', '```do-md\nCall finish.\n```', '## Callbacks',
    '| Name | Type | Description | Completes the run |\n| --- | --- | --- | --- |\n| [finish](#finish) | js | Deliver once. | Yes |',
    '### finish', '| Parameter | Type | Required | Description |\n| --- | --- | --- | --- |\n| text | string | yes | Original text. |',
    '```js\nawait deliver(text);\n```',
  ].join('\n\n');
  await writeFile(path,definition.replace('await deliver(text);','await deliver(;'));
  const bad = await validate({definition:path});
  assert.equal(bad.valid,false);assert.equal(bad.diagnostics[0].file,await realpath(path));
  await writeFile(path,definition);
  assert.equal((await validate({definition:path})).valid,true);
  const text = 'Quotes: "` and template text: {% doc.writeRaw(1); %}', received=[];
  await execute({definition:path,parameters:{deliver:value=>received.push(value)}},{connection,acp:async(_,__,call)=>{
    assert.deepEqual(received,[]);
    await call.callbacks.finish.handler({text});return {status:'accepted'};
  }});
  assert.deepEqual(received,[text]);
});
test(
  "run the shipped review across two ACP sessions, using real scoped MCP and the recording command",
  { timeout: 20000 },
  async () => {
    const events=[];
    const r = await run(
      {
        definition: processor,
        sources: [notes],
        parameters: { criteria: "Is the cutoff clear?" },
      },
      { connection,observe:e=>events.push(e) },
    );
    assert.deepEqual(r, { status: "completed" });
    const starts=events.filter(e=>e.type.endsWith('.started'));
    const contracts=starts.filter(e=>e.type==='contractor.contract.started');
    assert.equal(contracts.length,2);
    const parent=e=>starts.find(p=>p.operationId===e.parentOperationId);
    assert.equal(parent(contracts[0]).attributes.sourceLine,3);
    const callback=parent(contracts[1]);
    assert.equal(callback.attributes.name,'submitReview');
    assert.ok(callback.attributes.line>0);
    assert.equal(parent(parent(callback)).type,'acp.session.started');
    assert.doesNotMatch(JSON.stringify(events),/shortly before departure/);
  },
);
test("the JS API preserves callable arguments, settings precedence, and no-result", async () => {
  const seen = [];
  const acp = async (ctx, conn, call) => {
    seen.push([call.model, call.timeoutMs, call.sessionId]);
    if (call.terminal === "submitReview") {
      assert.match(call.prompt, /Rule text/);
      await call.callbacks.checkQuote.handler({ quote: "Rule" });
      await assert.rejects(
        () => call.callbacks.submitReview.handler({ finding: "Issue" }),
        /no-result/,
      );
    } else {
      await call.callbacks.verifyCitation.handler({ quote: "text" });
    }
    return { status: "no-result" };
  };
  const quotes = [];
  const r = await execute(
    {
      definition: contract,
      parameters: {
        subject: "Rule text",
        criteria: "Clear?",
        checkQuote: (q) => quotes.push(q),
      },
      settings: { model: "default", timeoutMs: 10000, sessionId: "parent" },
    },
    { connection, acp },
  );
  assert.deepEqual(r, { status: "no-result" });
  assert.deepEqual(quotes, ["Rule", "text"]);
  assert.deepEqual(seen, [
    ["example/precise-reviewer", 10000, "parent"],
    ["default", 30000, undefined],
  ]);
});
test("Rundown catalog and MCP reject serialized functions before opening an ACP session", async (t) => {
  const catalog = await loadCommands(
      new URL("../sources/commands.md", import.meta.url),
    ),
    rt = new Runtime(catalog);
  t.after(() => rt.close());
  const args = {
    definition: record,
    parameters: { finding: "text", verifyCitation: "fake" },
  };
  await assert.rejects(
    () => rt.invoke("execute", args),
    /Expected function for verifyCitation/,
  );
  const client = new Client({ name: "contractor-test", version: "1" });
  t.after(() => client.close());
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [join(root, "node_modules/@p10i/rundown/bin/rundown.mjs"), "--mcp"],
      cwd: root,
    }),
  );
  const tools = (await client.listTools()).tools.map((t) => t.name);
  for (const name of ["validate", "match", "run", "execute"])
    assert.ok(tools.includes(name));
  const response = await client.callTool({ name: "execute", arguments: args });
  assert.equal(response.isError, true);
  assert.match(JSON.stringify(response.content), /Expected function/);
});
