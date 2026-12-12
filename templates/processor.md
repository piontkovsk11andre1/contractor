{%
const r = options.reader;
r.heading(1);
r.heading(2, 'Parameters');
ctx.params = r.table('Name', 'Type', 'Required', 'Description');
r.heading(2, 'Pattern');
ctx.template = r.fence('do-md');
r.heading(2, 'Actions');
ctx.targets = r.definitions(r.table('Name', 'Type', 'Description'));
r.end();
%}
