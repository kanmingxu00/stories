import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { pickFace, pickPhotos } from '../pick';

// US-MEDIA-01: what happens to a chosen photo before anything leaves the phone.
// The picker, the resizer and the file are stood in for; a real phone is needed for the rest.

const mockLake = readFileSync(join(__dirname, '../../../e2e/fixtures/lake.jpg'));
const mockLaunch = jest.fn();
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: (o: unknown) => mockLaunch(o),
  UIImagePickerPreferredAssetRepresentationMode: { Current: 'current' },
}));

/** Every size asked for, every save, and how many pictures are held in memory. */
const mockAsked: number[] = [];
const mockSaved: { width: number; compress: number }[] = [];
let mockHeld = 0;
let mockMostHeld = 0;
/** Bytes a saved file has at a given quality. */
let mockBytes = (_compress: number): number => mockLake.length;
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: {
    manipulate: (source: string | { width: number; height: number }, { maxWidth }: { maxWidth: number }) => {
      if (source === 'file:///broken') throw new Error('no such picture');
      mockAsked.push(maxWidth);
      const from = typeof source === 'string' ? { width: 4000, height: 3000 } : source;
      const scale = Math.min(1, maxWidth / Math.max(from.width, from.height));
      return {
        release: () => undefined,
        renderAsync: async () => {
          mockMostHeld = Math.max(mockMostHeld, ++mockHeld);
          const size = { width: Math.round(from.width * scale), height: Math.round(from.height * scale) };
          return {
            ...size,
            release: () => void (mockHeld -= 1),
            saveAsync: async ({ compress }: { compress: number }) => {
              mockSaved.push({ width: size.width, compress });
              return { uri: `file:///cache/${size.width}-${compress}.jpg` };
            },
          };
        },
      };
    },
  },
}));
jest.mock('expo-file-system', () => ({
  File: class {
    uri: string;
    constructor(file: string) {
      this.uri = file;
    }
    async arrayBuffer() {
      const compress = Number(/-([\d.]+)\.jpg$/.exec(this.uri)?.[1]);
      // The same picture with more picture data, to make it as large as asked.
      const extra = Buffer.alloc(Math.max(0, mockBytes(compress) - mockLake.length), 1);
      return new Uint8Array(Buffer.concat([mockLake.subarray(0, -2), extra, mockLake.subarray(-2)])).buffer;
    }
  },
}));

const chose = (...uris: string[]) => ({ canceled: false, assets: uris.map((uri) => ({ uri })) });
beforeEach(() => {
  mockLaunch.mockReset();
  mockAsked.length = mockSaved.length = 0;
  mockHeld = mockMostHeld = 0;
  mockBytes = () => mockLake.length;
});

describe('US-MEDIA-01: choosing photos for a story', () => {
  it('US-MEDIA-01: makes two smaller files of each, with nothing about where or when', async () => {
    mockLaunch.mockResolvedValue(chose('file:///a', 'file:///b'));
    const { photos, failed } = await pickPhotos(3);
    expect(failed).toBe(0);
    expect(photos).toHaveLength(2);
    expect(photos[0]).toMatchObject({ width: 2048, height: 1536, previewUri: 'file:///cache/1080-0.75.jpg' });
    for (const bytes of [photos[0].card, photos[0].full!]) {
      const file = Buffer.from(bytes);
      expect(file.subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8]));
      ['Exif', 'GPS', 'Pretend'].forEach((trace) => expect(file.includes(trace)).toBe(false));
    }
    // One picture (and its small copy) in memory at a time, and none left.
    expect(mockMostHeld).toBe(2);
    expect(mockHeld).toBe(0);
  });

  it('US-MEDIA-01: asks the picker for images only, in order, no more than there is room for', async () => {
    mockLaunch.mockResolvedValue(chose('file:///a', 'file:///b', 'file:///c'));
    expect((await pickPhotos(2)).photos).toHaveLength(2);
    expect(mockLaunch).toHaveBeenCalledWith(
      expect.objectContaining({ mediaTypes: ['images'], orderedSelection: true, allowsMultipleSelection: true, selectionLimit: 2, exif: false, preferredAssetRepresentationMode: 'current' }),
    );
    mockLaunch.mockClear();
    expect(await pickPhotos(0)).toEqual({ photos: [], failed: 0 });
    expect(mockLaunch).not.toHaveBeenCalled();
  });

  it('US-MEDIA-01: one that can’t be used doesn’t lose the others', async () => {
    mockLaunch.mockResolvedValue(chose('file:///a', 'file:///broken', 'file:///b'));
    const { photos, failed } = await pickPhotos(4);
    expect([photos.length, failed]).toEqual([2, 1]);
  });

  it('US-MEDIA-01: a very detailed picture is saved again smaller, and refused if still over 3 MB', async () => {
    const MB = 1024 * 1024;
    mockBytes = (q) => (q === 0.8 ? 4 * MB : MB);
    mockLaunch.mockResolvedValue(chose('file:///a'));
    expect((await pickPhotos(1)).photos[0].full!.byteLength).toBeLessThan(3 * MB);
    expect(mockSaved.map((s) => s.compress)).toEqual([0.75, 0.8, 0.55]);
    mockBytes = (q) => (q === 0.75 ? MB : 4 * MB);
    expect(await pickPhotos(1)).toEqual({ photos: [], failed: 1 });
  });

  it('US-MEDIA-01: cancelling changes nothing; a picker that can’t fetch them says what to do', async () => {
    mockLaunch.mockResolvedValue({ canceled: true, assets: null });
    expect(await pickPhotos(4)).toEqual({ photos: [], failed: 0 });
    mockLaunch.mockRejectedValue(new Error('PHPhotosErrorDomain 3164'));
    await expect(pickPhotos(4)).rejects.toThrow(
      "Those photos couldn't be opened. Check your connection and try again, or choose them one at a time.",
    );
  });
});

describe('US-SELF-04: choosing a face', () => {
  it('US-SELF-04: one square crop, one small file', async () => {
    mockLaunch.mockResolvedValue(chose('file:///a'));
    expect(await pickFace()).toMatchObject({ width: 512, full: null });
    expect(mockAsked).toEqual([512]);
    expect(mockLaunch).toHaveBeenCalledWith(expect.objectContaining({ allowsEditing: true, aspect: [1, 1] }));
  });

  it('US-SELF-04: cancelled is nothing; one that can’t be used or opened says so', async () => {
    mockLaunch.mockResolvedValue({ canceled: true, assets: null });
    expect(await pickFace()).toBeNull();
    mockLaunch.mockResolvedValue(chose('file:///broken'));
    await expect(pickFace()).rejects.toThrow("That photo couldn't be used. Try another one.");
    mockLaunch.mockRejectedValue(new Error('x'));
    await expect(pickFace()).rejects.toThrow("That photo couldn't be opened. Check your connection and try again.");
  });
});
