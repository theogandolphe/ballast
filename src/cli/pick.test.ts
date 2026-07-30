import { describe, expect, it } from 'vitest';
import { maybePickCommand, shouldPick } from './pick.js';

const TTY = { stdinIsTTY: true, stdoutIsTTY: true };
const PIPED = { stdinIsTTY: false, stdoutIsTTY: false };

/** `node ballast <args...>` — argv always carries the runtime and script path. */
const argv = (...args: string[]) => ['/usr/bin/node', '/bin/ballast', ...args];

describe('shouldPick', () => {
  it('offers the picker for a bare invocation in a terminal', () => {
    expect(shouldPick(argv(), TTY)).toBe(true);
  });

  it('never offers it when neither stream is a terminal', () => {
    // This is the case that matters. CI is not a TTY, and a build tool that
    // blocked on a prompt would present as a hung job with no output — a far
    // worse failure than the discoverability problem the picker solves.
    expect(shouldPick(argv(), PIPED)).toBe(false);
  });

  it('never offers it when only one stream is a terminal', () => {
    // `ballast | tee log` and `ballast < /dev/null` both reach here. Either way
    // something is being redirected, and a prompt would land somewhere nobody
    // is looking.
    expect(shouldPick(argv(), { stdinIsTTY: true, stdoutIsTTY: false })).toBe(false);
    expect(shouldPick(argv(), { stdinIsTTY: false, stdoutIsTTY: true })).toBe(false);
  });

  it('never offers it when a command was already given', () => {
    for (const args of [
      ['check'],
      ['scan', '--write'],
      ['--help'],
      ['--version'],
      ['-C', '/tmp'],
    ]) {
      expect(shouldPick(argv(...args), TTY), args.join(' ')).toBe(false);
    }
  });
});

describe('maybePickCommand', () => {
  it('falls through to normal help when the gate is closed', async () => {
    // No prompt module is imported on this path, so a non-interactive run
    // cannot block even if @clack were to misbehave.
    await expect(maybePickCommand(argv(), PIPED)).resolves.toBeNull();
    await expect(maybePickCommand(argv('check'), TTY)).resolves.toBeNull();
  });
});
