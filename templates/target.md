### {% doc.line().trim().notEmpty().as('name'); %}

{% options.prose(doc);
   if (doc.fork().table().value?.headers[0] === 'Parameter') {
     doc.table().as('local'); options.prose(doc);
   }
   if (doc.remaining().startsWith('**Contract:**')) {
%}**Contract:** {% doc.link().as('contract');
   } else if (doc.remaining().startsWith('**Command:**')) {
%}**Command:** {% doc.codeSpan().as('command'); doc.regexp(/^[^\r\n\[]*/).as('connector'); doc.link().as('catalog'); doc.optional(doc => doc.regexp(/^\./).as('period'));
   } else {
     doc.codeBlock().as('body');
   }
   options.prose(doc);
   if (doc.fork().table().value?.headers[0] === 'Argument') {
     doc.table().as('bindings'); options.prose(doc);
   }
   if (doc.fork().heading(4).value === 'Session Configuration') {
     doc.context.settingsLine = doc.lineNumber;
%}#### Session Configuration

{% options.prose(doc); doc.table().as('settings'); options.prose(doc);
   }
   doc.scope('helpers', doc => {
     if (doc.fork().heading(4).value == null) return;
%}#### {% doc.line().trim().notEmpty().as('name'); %}

{% options.prose(doc); doc.codeBlock().as('body'); options.prose(doc);
   }); %}
