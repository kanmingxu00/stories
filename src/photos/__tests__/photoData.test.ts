import type { PhotoRequest, PhotoSize } from '@/api/contract';

import { photoData } from '../photoData';

const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 1, 2, 3, 250]);
const answer = (bytes: Uint8Array, ok = true) => ({ ok, arrayBuffer: async () => new Uint8Array(bytes).buffer });
const mockFetch = jest.fn();
const realFetch = globalThis.fetch;

let n = 0;
const photoRequest = jest.fn(
  async (id: string, size: PhotoSize): Promise<PhotoRequest> => ({ uri: `http://localhost/${id}/${size}.jpg`, headers: { Authorization: `Bearer token-${++n}` } }),
);

beforeEach(() => {
  n = 0;
  jest.clearAllMocks();
  mockFetch.mockReset();
  globalThis.fetch = mockFetch as unknown as typeof fetch;
});
afterAll(() => {
  globalThis.fetch = realFetch;
});

describe('US-MEDIA-02: a photo as part of a document', () => {
  it('is asked for as the signed-in person, and comes back as the picture alone', async () => {
    mockFetch.mockResolvedValue(answer(JPEG));
    const src = await photoData({ photoRequest }, 'p1');
    expect(photoRequest).toHaveBeenCalledWith('p1', 'card');
    expect(mockFetch).toHaveBeenCalledWith('http://localhost/p1/card.jpg', { headers: { Authorization: 'Bearer token-1' } });
    expect(src).toBe(`data:image/jpeg;base64,${Buffer.from(JPEG).toString('base64')}`);
  });

  it('is the same picture however big it is', async () => {
    const big = new Uint8Array(200_001).map((_, i) => (i * 7) % 256);
    big.set([0xff, 0xd8, 0xff]);
    mockFetch.mockResolvedValue(answer(big));
    expect(await photoData({ photoRequest }, 'p1')).toBe(`data:image/jpeg;base64,${Buffer.from(big).toString('base64')}`);
  });

  it('is tried once more, with a new request', async () => {
    mockFetch.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(answer(JPEG));
    await photoData({ photoRequest }, 'p1');
    expect(mockFetch.mock.calls.map(([, init]) => init.headers.Authorization)).toEqual(['Bearer token-1', 'Bearer token-2']);
  });

  it.each([
    ['a refusal', answer(JPEG, false)],
    ['something that is not a photo', answer(Uint8Array.from(Buffer.from('{"error":"no"}')))],
  ])('%s twice is a failure', async (_, response) => {
    mockFetch.mockResolvedValue(response);
    await expect(photoData({ photoRequest }, 'p1')).rejects.toThrow();
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });
});
