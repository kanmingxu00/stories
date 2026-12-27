import { inTime } from '../inTime';

// US-OFFLINE-01: nothing waits for ever on a weak signal.

const never = () => new Promise<never>(() => {});
const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms);

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('US-OFFLINE-01: work that is only waited for so long', () => {
  it('US-OFFLINE-01: answers as the work does, and leaves no timer behind', async () => {
    await expect(inTime(async () => 'yes')).resolves.toBe('yes');
    await expect(inTime(() => Promise.reject(new Error('no')))).rejects.toThrow('no');
    expect(jest.getTimerCount()).toBe(0);
  });

  it('US-OFFLINE-01: ends after 20 seconds, and tells the work', async () => {
    let signal!: AbortSignal;
    const failed = jest.fn();
    inTime((s) => ((signal = s), never())).catch(failed);
    await pass(19_999);
    expect([failed.mock.calls.length, signal.aborted]).toEqual([0, false]);
    await pass(1);
    expect([failed.mock.calls.length, signal.aborted]).toEqual([1, true]);
  });

  it('US-OFFLINE-01: or after its own time, with its own words', async () => {
    const failed = jest.fn();
    inTime(never, undefined, { ms: 60_000, late: () => new Error("Can't reach the server.") }).catch(failed);
    await pass(59_999);
    expect(failed).not.toHaveBeenCalled();
    await pass(1);
    expect(failed).toHaveBeenCalledWith(new Error("Can't reach the server."));
  });

  it('US-OFFLINE-01: ends at once when it is stopped, and never starts if it already was', async () => {
    const stop = new AbortController();
    const failed = jest.fn();
    inTime(never, stop.signal).catch(failed);
    stop.abort();
    await pass(0);
    expect(failed).toHaveBeenCalledTimes(1);
    const work = jest.fn(never);
    await expect(inTime(work, stop.signal)).rejects.toThrow();
    expect(work).not.toHaveBeenCalled();
  });
});
