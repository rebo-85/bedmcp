// The Claude desktop app gives up on a tool call after 4 minutes and shows no result. This answers
// first, so a slow call ends with what it was doing. The work itself is not stopped.
import { AsyncLocalStorage } from 'node:async_hooks';

export const CALL_LIMIT_MS = 210000;
const calls = new AsyncLocalStorage();

/** Notes how far the running call got, for the answer if it runs out of time. */
export function progress(text) {
  const call = calls.getStore();
  if (call) call.last = text;
}

export async function limitCall(name, work, ms = CALL_LIMIT_MS) {
  const call = {};
  let timer;
  const late = new Promise((res) => {
    timer = setTimeout(() => res({ isError: true, content: [{ type: 'text', text:
      `${name} timed out after ${Math.round(ms / 1000)} s (bedmcp's limit, under the desktop app's 4 minutes). `
      + (call.last ? `Last finished step: ${call.last}. ` : 'No step had finished. ')
      + 'The work was not stopped and may still be running: check game_status, server_sessions or sequence_last before calling it again.' }] }), ms);
  });
  try {
    return await Promise.race([calls.run(call, work), late]);
  } finally {
    clearTimeout(timer);
  }
}
