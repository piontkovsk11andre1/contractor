# {% doc.line().trim().notEmpty().as('title'); options.notes(doc); %}

## Parameters

{% options.prose(doc); doc.table().as('params'); options.notes(doc); %}

## Pattern

{% options.prose(doc); doc.codeBlock().as('template'); options.notes(doc); %}

## Actions

{% options.prose(doc); doc.table().as('index');
   options.prose(doc);
   doc.scope('details', entry => options.detail(entry));
   doc.assertConsumed(); %}
