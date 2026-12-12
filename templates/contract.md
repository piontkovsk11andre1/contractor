{%
const r = options.reader;
r.heading(1);
r.heading(2, 'Parameters');
ctx.params = r.table('Name', 'Type', 'Required', 'Description');
r.heading(2, 'Prompt');
ctx.template = r.fence('do-md');
if (r.atHeading(2, 'Tools')) {
  r.heading(2, 'Tools');
  ctx.tools = r.table('Server', 'Transport', 'Connection', 'Tool');
}
r.heading(2, 'Callbacks');
ctx.targets = r.definitions(r.table('Name', 'Type', 'Description', 'Completes the run'));
if (r.atHeading(2, 'Session Configuration')) {
  r.heading(2, 'Session Configuration');
  ctx.settings = r.table('Option', 'Value (JSON)');
}
r.end();
%}
