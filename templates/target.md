{%
const r = options.reader, { type, callback } = data;
if (callback && r.atTable('Parameter')) {
  ctx.local = r.table('Parameter', 'Type', 'Required', 'Description');
}
if (type === 'js') {
  ctx.bodyLine = r.line();
  ctx.body = r.fence('js');
} else {
  ctx.destination = r.targetLink(type === 'contract' ? 'Contract:' : 'Command:');
  if (r.atTable('Argument')) ctx.bindings = r.table('Argument', 'Source');
  if (r.atHeading(4, 'Session Configuration')) {
    if (type !== 'contract') r.fail('Session Configuration applies only to a contract call');
    r.heading(4, 'Session Configuration');
    ctx.settings = r.table('Option', 'Value (JSON)');
  }
  ctx.helpers = [];
  while (r.atHeading(4)) {
    const name = r.heading(4), line = r.line();
    ctx.helpers.push({name, line, body:r.fence('js')});
  }
}
%}
