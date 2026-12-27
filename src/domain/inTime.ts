/**
 * Stops waiting after 20 seconds (`ms`), or as soon as `stop` says so, with the
 * error `late` makes. On a weak signal a request can otherwise stay open for
 * ever. Both halves are needed: supabase-js refreshes an expired token before
 * it sends anything and ignores the signal meanwhile, so the race ends the
 * wait, and the signal keeps a request that hasn't started from going out late.
 */
export async function inTime<T>(
  work: (signal: AbortSignal) => Promise<T>,
  stop?: AbortSignal,
  { ms = 20_000, late = () => new Error('It took too long, or was stopped.') }: { ms?: number; late?: () => Error } = {},
): Promise<T> {
  const abort = new AbortController();
  let end!: () => void;
  const ended = new Promise<never>((_, reject) => {
    end = () => {
      reject(late());
      abort.abort();
    };
  });
  const timer = setTimeout(end, ms);
  stop?.addEventListener('abort', end);
  try {
    if (stop?.aborted) end();
    const answer = abort.signal.aborted ? ended : work(abort.signal);
    // Losing the race must not surface later as an unhandled rejection.
    answer.catch(() => {});
    return await Promise.race([ended, answer]);
  } finally {
    clearTimeout(timer);
    stop?.removeEventListener('abort', end);
  }
}
