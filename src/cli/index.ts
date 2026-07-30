#!/usr/bin/env node
import { Command } from 'commander';
import pc from 'picocolors';
import { BallastError } from '../agents/runtime/errors.js';
import { BALLAST_VERSION } from '../version.js';
import { registerCheck } from './commands/check.js';
import { registerClassify } from './commands/classify.js';
import { registerDemo } from './commands/demo.js';
import { registerGenerate } from './commands/generate.js';
import { registerInit } from './commands/init.js';
import { registerScan } from './commands/scan.js';
import { maybePickCommand } from './pick.js';

const program = new Command();

program
  .name('ballast')
  .description(
    'Compliance-as-code for AI systems.\n\n' +
      'Scan a repository for its AI surface, classify it against the EU AI Act,\n' +
      'generate the governance artifacts, and catch drift in CI.',
  )
  .version(BALLAST_VERSION, '-v, --version')
  .option('-C, --cwd <path>', 'run as if started in <path>', process.cwd())
  .showHelpAfterError('(run `ballast --help` for usage)');

registerInit(program);
registerScan(program);
registerClassify(program);
registerGenerate(program);
registerCheck(program);
registerDemo(program);

program.addHelpText(
  'after',
  `
Typical first run:
  ${pc.dim('$')} ballast init            ${pc.dim('describe the system once')}
  ${pc.dim('$')} ballast scan --write    ${pc.dim('record the AI surface')}
  ${pc.dim('$')} ballast classify        ${pc.dim('propose a risk classification, you confirm it')}
  ${pc.dim('$')} ballast generate        ${pc.dim('write the documents')}
  ${pc.dim('$')} ballast check           ${pc.dim('add this to CI')}

No API key? ${pc.dim('ballast demo')} scans the bundled example and shows a drift check.
Those two stages never call a model. ${pc.dim('classify')} and ${pc.dim('generate')} do.
`,
);

try {
  const argv = (await maybePickCommand(process.argv)) ?? process.argv;
  await program.parseAsync(argv);
} catch (error) {
  reportAndExit(error);
}

/**
 * Known failure modes print the remediation they already carry. Anything else
 * keeps its stack: an error nobody anticipated is one the maintainer needs to
 * see in full, and truncating it would only move the debugging cost.
 */
function reportAndExit(error: unknown): never {
  if (error instanceof BallastError) {
    process.stderr.write(`\n${pc.red(error.message)}\n\n`);
    process.exit(error.exitCode);
  }

  process.stderr.write(`\n${pc.red('Ballast hit an unexpected error.')}\n`);
  process.stderr.write(
    pc.dim('Please report this at https://github.com/theogandolphe/ballast/issues\n\n'),
  );
  process.stderr.write(
    `${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`,
  );
  process.exit(1);
}
