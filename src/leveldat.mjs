// The "experiments" switches in a Bedrock world's level.dat: an 8 byte header (version, length),
// then little-endian NBT. Beta APIs is the "gametest" experiment.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const byteTag = (name) => Buffer.concat([Buffer.from([1, name.length, 0]), Buffer.from(name, 'latin1')]);
const EXPERIMENTS = Buffer.from('\x0a\x0b\x00experiments', 'latin1'); // the compound's header
// The game sets the last two itself when an experiment is turned on in its settings.
const BETA_SWITCHES = ['gametest', 'experiments_ever_used', 'saved_with_toggled_experiments'];

// true or false as the world folder's level.dat says; null: cannot tell (no file).
export function betaApis(world) {
  try {
    const dat = readFileSync(join(world, 'level.dat'));
    const tag = byteTag('gametest');
    const at = dat.indexOf(tag);
    return at >= 0 && dat[at + tag.length] === 1;
  } catch { return null; }
}

// level.dat bytes with Beta APIs on; the input is not changed.
export function withBetaApis(dat) {
  if (dat.length < 12 || dat[8] !== 10 || dat[dat.length - 1] !== 0 || dat.readUInt32LE(4) !== dat.length - 8) throw new Error('level.dat is not in the expected format');
  let out = Buffer.from(dat);
  // No experiments yet: add an empty compound just before the root's end byte.
  if (out.indexOf(EXPERIMENTS) < 0) out = Buffer.concat([out.subarray(0, -1), EXPERIMENTS, Buffer.from([0, 0])]);
  for (const name of BETA_SWITCHES) {
    const tag = byteTag(name);
    const at = out.indexOf(tag);
    if (at >= 0) { out[at + tag.length] = 1; continue; }
    const into = out.indexOf(EXPERIMENTS) + EXPERIMENTS.length;
    out = Buffer.concat([out.subarray(0, into), tag, Buffer.from([1]), out.subarray(into)]);
  }
  out.writeUInt32LE(out.length - 8, 4);
  return out;
}
