#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Delegate to Rundown's declared CLI in this process so signals, stdio and
// exit status behave just as they do when running Rundown directly.
const manifest = new URL(import.meta.resolve('@p10i/rundown/package.json'));
const { bin } = JSON.parse(readFileSync(manifest, 'utf8'));
const cli = new URL(bin.rundown, manifest);
const catalog = fileURLToPath(new URL('../sources/commands.md', import.meta.url));
process.argv.splice(1, 1, fileURLToPath(cli), '--commands', catalog);
await import(cli.href);
