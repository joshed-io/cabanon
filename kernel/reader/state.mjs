// Keep just visitor choices. Entry ids survive reordering, text changes and
// page breaks. Losing a choice is harmless when storage is disabled.
export function prune(m, state) {
  const keys = new Set();
  for (const { id, kind, content: c } of m.things) {
    for (const i of c?.items ?? []) keys.add('tick:' + i.id);
    if (kind === 'timer') keys.add('minutes:' + id);
    const rows = c?.cards ?? c?.pages;
    if (rows?.some((r) => r.id === state['row:' + id])) {
      keys.add('row:' + id);
      if (c.cards) keys.add('back:' + id);
    }
  }
  if (m.rooms.some((r) => r.id === state.pose?.room)) keys.add('pose');
  return Object.fromEntries(Object.entries(state).filter(([k]) => keys.has(k)));
}
export function snapshot(m, state, base) {
  const data = structuredClone(m);
  data.id = 'reader';
  data.seq = 0;
  for (const t of data.things) {
    const c = t.content;
    for (const p of [c, ...(c?.pictures ?? [])]) if (p?.url) p.url = new URL(p.url, base).href;
    for (const i of c?.items ?? []) if (i.done !== undefined) i.done = state['tick:' + i.id] ?? i.done;
    if (c?.minutes) c.minutes = state['minutes:' + t.id] ?? c.minutes;
  }
  return data;
}
