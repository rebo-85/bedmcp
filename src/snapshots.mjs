// World snapshots with the time each one was saved.
import { statSync } from 'node:fs';
import { join } from 'node:path';

const two = (n) => String(n).padStart(2, '0');
const localTime = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;

// A snapshot's folder is written once, when it is saved, so its modified time is the save time.
export const savedAt = (root, name) => localTime(statSync(join(root, name)).mtime);

// Newest first.
export const datedSnapshots = (root, names) => names
  .map((name) => ({ name, time: statSync(join(root, name)).mtimeMs }))
  .sort((a, b) => b.time - a.time)
  .map(({ name }) => ({ name, saved: savedAt(root, name) }));
