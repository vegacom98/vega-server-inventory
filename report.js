'use strict';
// A database-free adaptation of VegaServer's game version matrix.
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');
const { createReport, formats } = require('./matrix');

const help = [
  'Usage: node report.js [options] snapshot.json [more.json ...]',
  '  --at <ISO timestamp>      Reference time, defaults to now',
  '  --max-age <minutes>       Staleness threshold, defaults to 60',
  '  --format text|json|html|csv|tasks  Use tasks for an actionable TSV checklist',
  '  --folder <directory>     Include regular JSON snapshots in this folder',
  '  --output <filename>       Create a new report instead of writing to stdout',
].join('\n');

function main(args) {
  const { values, positionals } = parseArgs({
    args, allowPositionals: true, options: {
      at: { type: 'string' },
      'max-age': { type: 'string', default: '60' },
      format: { type: 'string', default: 'text' },
      output: { type: 'string' },
      folder: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) return console.log(help);
  if (values.folder !== undefined) {
    const files = fs.readdirSync(values.folder, { withFileTypes: true })
      .filter(f => f.isFile() && /\.json$/i.test(f.name)).map(f => f.name).sort();
    if (!files.length) throw Error('Folder has no JSON snapshots');
    for (const name of files) positionals.push(path.join(values.folder, name));
  }
  if (!Object.hasOwn(formats, values.format) || !positionals.length) throw Error(help);
  const docs = positionals.map(file => {
    const stat = fs.statSync(file);
    if (!stat.isFile() || stat.size > 4 * 1024 * 1024) throw Error('Expected regular JSON files up to 4 MiB each');
    return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  });
  const result = createReport(docs, values.at, Number(values['max-age']));
  const text = formats[values.format](result) + (values.format === 'csv' ? '\r\n' : '\n');
  if (values.output) fs.writeFileSync(values.output, text, { flag: 'wx' });
  else process.stdout.write(text);
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
