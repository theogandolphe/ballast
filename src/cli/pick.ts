import { BALLAST_VERSION } from '../version.js';

/** Injected so the gate can be tested without a real terminal. */
export interface PickEnvironment {
  stdinIsTTY: boolean;
  stdoutIsTTY: boolean;
}

const COMMANDS = [
  { value: 'demo', hint: 'see it work on a bundled example — free' },
  { value: 'init', hint: 'describe this system once — free' },
  { value: 'scan', hint: 'find the AI in this repository — free' },
  { value: 'check', hint: 'has the AI surface drifted? — free' },
  { value: 'classify', hint: 'four agents propose a risk tier — costs cents' },
  { value: 'generate', hint: 'write the documents — costs cents' },
  { value: 'help', hint: 'the full command reference' },
];

/**
 * Whether a bare `ballast` should offer a picker rather than print help.
 *
 * Both streams must be a terminal. CI is never one, so a pipeline keeps getting
 * help text and an exit — a build tool that blocked on a prompt would be a far
 * worse failure than the discoverability problem the picker solves, and it is
 * the kind that presents as a hung job with no output.
 */
export function shouldPick(argv: string[], env: PickEnvironment): boolean {
  const bare = argv.length <= 2;
  return bare && env.stdinIsTTY && env.stdoutIsTTY;
}

/**
 * Ask which command to run, and return the argv to parse instead.
 *
 * Returns null when the gate is closed or the user cancels, so the caller falls
 * through to commander's normal help.
 */
export async function maybePickCommand(
  argv: string[],
  env: PickEnvironment = { stdinIsTTY: !!process.stdin.isTTY, stdoutIsTTY: !!process.stdout.isTTY },
): Promise<string[] | null> {
  if (!shouldPick(argv, env)) return null;

  const { intro, select, isCancel, note } = await import('@clack/prompts');

  intro(`ballast ${BALLAST_VERSION}`);

  const choice = await select({
    message: 'What would you like to do?',
    options: COMMANDS.map((c) => ({ value: c.value, label: c.value, hint: c.hint })),
  });

  if (isCancel(choice) || typeof choice !== 'string') return null;

  // Naming the command is the point: the picker teaches what to type next time,
  // rather than becoming the only way in.
  note(`ballast ${choice}`, 'running');
  return [...argv.slice(0, 2), choice];
}
