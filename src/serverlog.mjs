// What server_logs shows of the server's console. bedmcp's own answers travel as log lines (blocks,
// entity details, bot replies): they are long and bury the project's lines.
const OWN_REPLY = /\[Scripting\] (?:bedmcp-(?:blocks|inspect|view) \w+ |BEDMCPBOT#(?!load )\w+ )/;

// The bot pack cannot load in a world without Beta APIs. That is expected, not a server error:
// botPackError says it where the bots are needed.
export const expectedError = (line) => /Plugin \[bedmcp bots\b.*Beta APIs experiment is not enabled/i.test(line);

const EXPECTED_NOTE = " (expected: Beta APIs is off, so bedmcp's own bot pack did not load; not from your add-on)";

// Leaves out bedmcp's replies and labels the expected bot pack error; the input is not changed.
export function tidyLog(lines) {
  const kept = lines.filter((x) => !OWN_REPLY.test(x.line));
  const shown = kept.map((x) => (expectedError(x.line) ? { ...x, line: x.line + EXPECTED_NOTE } : x));
  return { shown, hidden: lines.length - kept.length };
}
