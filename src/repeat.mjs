// A sequence step that runs its own steps again and again, until a server command says it is done.
import { checkExpect } from './sequence-report.mjs';

export const REPEAT_TIMES = 20;
export const REPEAT_MOST = 100;
export const REPEAT_SEC = 120;
// Under the limit for one tool call (limit.mjs), so the run still gets an answer.
export const REPEAT_MOST_SEC = 180;

function parse(spec) {
  const { steps, until, times, timeoutSec = REPEAT_SEC } = spec ?? {};
  if (!Array.isArray(steps) || !steps.length || steps.some((s) => !s || typeof s !== 'object')) throw new Error('repeat needs steps: a list of sequence steps');
  if (steps.some((s) => s.repeat !== undefined || s.screenshot !== undefined)) throw new Error('repeat cannot hold another repeat or a screenshot: put the screenshot after it');
  if (until === undefined && times === undefined) throw new Error('repeat needs until (a command) or times');
  const done = typeof until === 'string' ? { command: until } : until;
  if (done !== undefined && typeof done?.command !== 'string') throw new Error('repeat: until is a command, or {command, expect}');
  if (done?.expect !== undefined) {
    const why = checkExpect(done.expect, { output: '' });
    if (why?.startsWith('expect needs')) throw new Error(`repeat: ${why}`);
  }
  const most = times ?? REPEAT_TIMES;
  if (!Number.isInteger(most) || most < 1 || most > REPEAT_MOST) throw new Error(`repeat: times is a whole number from 1 to ${REPEAT_MOST}`);
  if (!(timeoutSec > 0)) throw new Error('repeat: timeoutSec is a number of seconds above 0');
  return { steps, done, most, seconds: Math.min(timeoutSec, REPEAT_MOST_SEC) };
}

// step(st) runs one step and returns {ok, out}; command(text) returns a server command's output.
// Without expect, until is met when the command succeeds. It is checked after each pass.
export async function repeatSteps(spec, { step, command, now = Date.now, progress = () => {} }) {
  const { steps, done, most, seconds } = parse(spec);
  const start = now();
  const spent = () => +((now() - start) / 1000).toFixed(1);
  let last = '';
  const inTime = (pass) => {
    if (spent() >= seconds) throw new Error(`repeat: ${seconds} s passed in pass ${pass}${last ? `, until not met (last: ${last})` : ''}`);
  };
  for (let pass = 1; pass <= most; pass++) {
    for (const [i, st] of steps.entries()) {
      inTime(pass);
      const { ok, out } = await step(st);
      if (!ok) throw new Error(`repeat: pass ${pass}, step ${i + 1} ${JSON.stringify(st)} failed: ${out?.error ?? JSON.stringify(out)}`);
    }
    if (done) {
      const output = await command(done.command);
      const met = done.expect === undefined ? /^success=true/.test(output) : !checkExpect(done.expect, { output });
      last = output.replace(/\s*\r?\n\s*/g, ' ').trim().slice(0, 200);
      if (met) return { passes: pass, met: true, seconds: spent() };
    }
    progress(`repeat pass ${pass} of ${most}`);
  }
  if (done) throw new Error(`repeat: until not met after ${most} passes (last: ${last})`);
  return { passes: most, seconds: spent() };
}
