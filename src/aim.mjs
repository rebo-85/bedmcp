// Block targets, and what interact_block says about where its click went.

// {block: [x, y, z]} means that block itself: its centre, not the corner the numbers name.
// null for every other target.
export function blockTarget(t) {
  if (!t || typeof t !== 'object' || Array.isArray(t) || t.block === undefined) return null;
  const v = t.block;
  if (!Array.isArray(v) || v.length !== 3 || !v.every((n) => Number.isFinite(Number(n)))) throw new Error(`a block target is {"block": [x, y, z]}, not ${JSON.stringify(t)}`);
  const [x, y, z] = v.map((n) => Math.floor(Number(n)));
  return { at: { x: x + 0.5, y, z: z + 0.5 }, eye: { x: x + 0.5, y: y + 0.5, z: z + 0.5 } };
}

const spot = (p) => p.map((n) => Math.floor(n)).join(' ');

// wanted: the block asked for, [x, y, z]. seen: what the inspect pack found on the view line,
// {block: {id, at}, entity, distance}, or null when it did not answer.
export function hitReport(wanted, seen) {
  const want = spot(wanted);
  if (!seen || seen.error) return `hit: unknown (${seen?.error ?? 'the inspect pack did not answer: server_restart loads it'})`;
  const far = seen.distance === undefined ? '' : ` (${seen.distance} blocks from the eye)`;
  if (seen.entity) return `MISSED ${want}: ${seen.entity} was in the way${far}`;
  if (!seen.block) return `MISSED ${want}: the crosshair was on nothing`;
  const found = `${seen.block.id} at ${spot(seen.block.at)}`;
  return spot(seen.block.at) === want ? `hit: ${found}${far}` : `MISSED ${want}: the crosshair was on ${found}${far}`;
}
