/** As long as a save is waited for (src/api/supabase.ts). */
const LIMIT_MS = 20_000;

/**
 * Stops waiting after 20 seconds, or as soon as `stop` says so. On a weak
 * signal a request can otherwise stay open for ever. The work is told through
 * its signal, and what it still does is ignored.
 */
export async function inTime<T>(work: (signal: AbortSignal) => Promise<T>, stop?: AbortSignal): Promise<T> {
  const abort = new AbortController();
  let end!: () => void;
  const ended = new Promise<never>((_, reject) => {
    end = () => {
      reject(new Error('It took too long, or was stopped.'));
      abort.abort();
    };
  });
  const timer = setTimeout(end, LIMIT_MS);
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
