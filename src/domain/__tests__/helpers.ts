import type { Ctx } from '../commands';
import type { State } from '../types';

export function testCtx(start = '2026-10-01T12:00:00.000Z'): Ctx {
  let clock = Date.parse(start);
  let n = 0;
  return {
    now: () => new Date((clock += 1000)).toISOString(),
    newId: (prefix) => `${prefix}_${++n}`,
  };
}

export function unwrap<T>(r: { ok: true; state: State; value: T } | { ok: false; reason: string }) {
  if (!r.ok) throw new Error(r.reason);
  return r;
}

export const tok = (display: string, id: string) => `@[${display}](p:${id})`;
