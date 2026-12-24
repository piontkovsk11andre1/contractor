# {% doc.line().trim().notEmpty().as('title'); options.notes(doc); %}

## Parameters

{% options.prose(doc); doc.table().as('params'); options.notes(doc); %}

## Prompt

{% options.prose(doc); doc.codeBlock().as('template'); options.notes(doc);
   doc.optional(doc => { %}

## Tools

{% options.prose(doc); doc.table().as('tools'); options.notes(doc); }); %}

## Callbacks

{% options.prose(doc); doc.table().as('index');
   options.prose(doc);
   doc.scope('details', entry => options.detail(entry));
   if (doc.fork().heading(2).value === 'Session Configuration') {
%}## Session Configuration

{% options.prose(doc); doc.table().as('settings'); options.prose(doc);
   }
   doc.assertConsumed(); %}
