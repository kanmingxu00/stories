import { AppState, type AppStateStatus } from 'react-native';

// What happened, in order.
const mockLog: string[] = [];

jest.mock('../diskTraces', () => ({
  forgetRequests: () => mockLog.push('requests forgotten'),
  forgetTraces: () => mockLog.push('all traces forgotten'),
  forgetAfter: (send: typeof fetch) => async (...args: Parameters<typeof fetch>) => {
    const answer = await send(...args);
    mockLog.push('to be forgotten');
    return answer;
  },
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@supabase/supabase-js', () => ({
  createClient: (_url: string, _key: string, options: { global: { fetch: typeof fetch } }) => {
    mockLog.push('client made');
    mockFetch = options.global.fetch;
    return {
      auth: { startAutoRefresh: () => mockLog.push('refresh on'), stopAutoRefresh: () => mockLog.push('refresh off') },
    };
  },
}));

let mockFetch: typeof fetch;
let change: (state: AppStateStatus) => void;

beforeEach(() => {
  mockLog.length = 0;
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://localhost';
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'key';
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    change = listener as typeof change;
    return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>;
  });
  jest.isolateModules(() => void jest.requireActual('../supabase'));
});
afterEach(() => jest.restoreAllMocks());

describe('US-PRIVACY-11: requests do not stay on the phone', () => {
  it('what an earlier start or version left goes before the first request can be made', () => {
    expect(mockLog).toEqual(['all traces forgotten', 'client made']);
  });

  it('leaving the app forgets requests again, but not files in use, such as one in the share sheet', () => {
    mockLog.length = 0;
    change('inactive');
    change('background');
    expect(mockLog.filter((l) => l === 'requests forgotten').length).toBeGreaterThan(0);
    expect(mockLog).not.toContain('all traces forgotten');
    mockLog.length = 0;
    change('active');
    expect(mockLog).toEqual(['refresh on']);
  });

  it('every request of the client is forgotten, and a busy server still does not sign anyone out', async () => {
    const real = globalThis.fetch;
    globalThis.fetch = jest.fn(async () => new Response('{}', { status: 429 }));
    try {
      mockLog.length = 0;
      const answer = await mockFetch('http://localhost/auth/v1/token?grant_type=refresh_token');
      expect(answer.status).toBe(503);
      expect(mockLog).toEqual(['to be forgotten']);
    } finally {
      globalThis.fetch = real;
    }
  });
});
