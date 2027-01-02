// "execute as @e[...] run scriptevent bedmcp:inspect <nonce>" prints one line of details per entity.
import { system, world } from '@minecraft/server';

const round = (n) => Math.round(n * 100) / 100;

// What a stack is beyond its id: the custom name, and the wear of a tool.
function wear(item) {
  const d = item.getComponent('minecraft:durability');
  return d ? { damage: d.damage, maxDurability: d.maxDurability } : undefined;
}

function details(e) {
  const has = (c) => { try { return e.getComponent(c); } catch { return undefined; } };
  const out = { type: e.typeId, id: e.id, pos: [e.location.x, e.location.y, e.location.z].map(round) };
  if (e.nameTag) out.name = e.nameTag;
  const stack = has('minecraft:item')?.itemStack;
  if (stack) out.item = { id: stack.typeId, count: stack.amount, ...(stack.nameTag ? { name: stack.nameTag } : {}), ...wear(stack) };
  const health = has('minecraft:health');
  if (health) out.health = [round(health.currentValue), round(health.effectiveMax)];
  for (const c of ['color', 'color2', 'variant', 'mark_variant', 'skin_id']) {
    const v = has('minecraft:' + c);
    if (v) out[c] = v.value;
  }
  for (const c of ['is_baby', 'is_tamed', 'is_sheared', 'is_saddled', 'is_ignited', 'onfire']) if (has('minecraft:' + c)) out[c] = true;
  const tags = e.getTags();
  if (tags.length) out.tags = tags;
  const effects = e.getEffects().map((f) => f.typeId);
  if (effects.length) out.effects = effects;
  const props = e.getDynamicPropertyIds();
  if (props.length) out.dynamic = Object.fromEntries(props.slice(0, 20).map((k) => [k, e.getDynamicProperty(k)]));
  return out;
}

function blocks(dimension, box, type) {
  const [ax, ay, az, bx, by, bz] = box;
  const lo = [Math.min(ax, bx), Math.min(ay, by), Math.min(az, bz)];
  const hi = [Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz)];
  const volume = lo.reduce((n, v, i) => n * (hi[i] - v + 1), 1);
  if (!(volume <= 32768)) return { error: 'the box must hold at most 32768 blocks' };
  const out = { counts: {}, containers: [], matches: [], unloaded: 0 };
  const where = world.getDimension(dimension);
  for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
    let block;
    try { block = where.getBlock({ x, y, z }); } catch { /* outside the world */ }
    if (!block) { out.unloaded++; continue; }
    const id = block.typeId;
    out.counts[id] = (out.counts[id] ?? 0) + 1;
    if (type && id.includes(type) && out.matches.length < 100) out.matches.push([x, y, z, id]);
    const container = block.getComponent('minecraft:inventory')?.container;
    if (!container || out.containers.length >= 20) continue;
    const items = [];
    for (let slot = 0; slot < container.size; slot++) {
      const item = container.getItem(slot);
      if (!item) continue;
      const used = wear(item);
      items.push([slot, item.typeId, item.amount, ...(item.nameTag ? [item.nameTag] : []), ...(used?.damage ? [used] : [])]);
    }
    out.containers.push({ pos: [x, y, z], type: id, items });
  }
  return out;
}

// What a player's crosshair is on: the first block on the view line, or an entity in front of it.
function view(player) {
  const eye = player.getHeadLocation();
  const seen = player.getBlockFromViewDirection({ maxDistance: 12, includePassableBlocks: true });
  const out = {};
  if (seen) {
    const { x, y, z } = seen.block.location;
    out.block = { id: seen.block.typeId, at: [x, y, z] };
    out.distance = round(Math.hypot(x + seen.faceLocation.x - eye.x, y + seen.faceLocation.y - eye.y, z + seen.faceLocation.z - eye.z));
  }
  const front = player.getEntitiesFromViewDirection({ maxDistance: out.distance ?? 12 })
    .find((h) => h.entity.typeId !== 'minecraft:item' && h.entity.typeId !== 'minecraft:xp_orb');
  if (front) { out.entity = front.entity.typeId; out.distance = round(front.distance); }
  return out;
}

system.afterEvents.scriptEventReceive.subscribe(({ id, message, sourceEntity }) => {
  if (id !== 'bedmcp:view' || !sourceEntity?.isValid) return;
  let data;
  try { data = view(sourceEntity); } catch (error) { data = { error: String(error) }; }
  console.warn(`bedmcp-view ${message} ${JSON.stringify(data)}`);
}, { namespaces: ['bedmcp'] });

system.afterEvents.scriptEventReceive.subscribe(({ id, message }) => {
  if (id !== 'bedmcp:blocks') return;
  const [nonce, dimension, ...rest] = message.split(' ');
  let data;
  try { data = blocks(dimension, rest.slice(0, 6).map(Number), rest[6]); } catch (error) { data = { error: String(error) }; }
  console.warn(`bedmcp-blocks ${nonce} ${JSON.stringify(data)}`);
}, { namespaces: ['bedmcp'] });

system.afterEvents.scriptEventReceive.subscribe(({ id, message, sourceEntity }) => {
  if (id !== 'bedmcp:inspect' || !sourceEntity?.isValid) return;
  let data;
  try { data = details(sourceEntity); } catch (error) { data = { id: sourceEntity.id, error: String(error) }; }
  console.warn(`bedmcp-inspect ${message} ${JSON.stringify(data)}`);
}, { namespaces: ['bedmcp'] });
