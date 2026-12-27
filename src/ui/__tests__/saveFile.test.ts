import * as Sharing from 'expo-sharing';

import { forgetFile, nameFile, saveFile } from '../saveFile';

/** What is on the phone: folders and files by path. A file's words are there only once writing is over. */
const mockDisk = new Map<string, string | null>();
let mockFull = false;

jest.mock('expo-file-system', () => {
  class Entry {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
    }
    get exists() {
      return mockDisk.has(this.uri);
    }
    create() {
      if (this.exists) throw new Error('already there');
      mockDisk.set(this.uri, null);
    }
    delete() {
      if (!this.exists) throw new Error('not there');
      for (const path of [...mockDisk.keys()]) if (path === this.uri || path.startsWith(`${this.uri}/`)) mockDisk.delete(path);
    }
    get parentDirectory() {
      return { uri: this.uri.replace(/\/[^/]+$/, '') };
    }
    rename(name: string) {
      const to = `${this.parentDirectory.uri}/${name}`;
      if (!this.exists || mockDisk.has(to)) throw new Error('cannot');
      mockDisk.set(to, mockDisk.get(this.uri)!).delete(this.uri);
      this.uri = to;
    }
    async write(text: string) {
      await Promise.resolve();
      if (mockFull) throw new Error('No space left on device');
      mockDisk.set(this.uri, text);
    }
  }
  return { Directory: Entry, File: Entry, Paths: { cache: { uri: 'file:///cache' } } };
});
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));

const share = Sharing.shareAsync as jest.Mock;
const available = Sharing.isAvailableAsync as jest.Mock;
const NAME = 'Stories copy 2026-12-25.html';

beforeEach(() => {
  mockDisk.clear();
  mockFull = false;
  share.mockReset().mockResolvedValue(undefined);
  available.mockReset().mockResolvedValue(true);
});

describe('US-EXPORT-01: handing the copy over', () => {
  it('shares a whole file, then keeps nothing on the phone', async () => {
    let seen: string | null | undefined;
    share.mockImplementation(async (uri: string) => {
      seen = mockDisk.get(uri);
    });
    await saveFile(NAME, '<p>Words</p>');
    expect(share).toHaveBeenCalledWith(`file:///cache/save-copy/${NAME}`, { mimeType: 'text/html', UTI: 'public.html', dialogTitle: 'Save a copy' });
    expect(seen).toBe('<p>Words</p>');
    expect(mockDisk.size).toBe(0);
  });

  it('clears away one left behind when the app was closed while sharing', async () => {
    mockDisk.set('file:///cache/save-copy', null).set('file:///cache/save-copy/old.html', 'Old words');
    share.mockImplementation(async () => {
      expect([...mockDisk.keys()]).not.toContain('file:///cache/save-copy/old.html');
    });
    await saveFile(NAME, 'x');
    expect(share).toHaveBeenCalled();
  });

  it('keeps nothing when sharing goes wrong either', async () => {
    share.mockRejectedValue(new Error('no'));
    await expect(saveFile(NAME, 'x')).rejects.toMatchObject({ problem: 'share' });
    expect(mockDisk.size).toBe(0);
  });

  it('says when the file could not be written, and shares nothing', async () => {
    mockFull = true;
    await expect(saveFile(NAME, 'x')).rejects.toMatchObject({ problem: 'write' });
    expect(share).not.toHaveBeenCalled();
    expect(mockDisk.size).toBe(0);
  });

  it('writes nothing where sharing is not possible', async () => {
    available.mockResolvedValue(false);
    await expect(saveFile(NAME, 'x')).rejects.toMatchObject({ problem: 'unavailable' });
    expect(mockDisk.size).toBe(0);
  });

  it('opens no sheet once the screen is closed', async () => {
    await saveFile(NAME, 'x', () => true);
    expect(share).not.toHaveBeenCalled();
    expect(mockDisk.size).toBe(0);
  });
});

it('US-EXPORT-03: a finished PDF is forgotten, and forgetting one that is gone is fine', () => {
  mockDisk.set('file:///cache/Print/a.pdf', 'pdf');
  forgetFile('file:///cache/Print/a.pdf');
  forgetFile('file:///cache/Print/a.pdf');
  expect(mockDisk.size).toBe(0);
});

it('US-EXPORT-03: a book gets a name a person would know, over one left behind, or keeps its own', () => {
  mockDisk.set('file:///cache/Print/A3E8.pdf', 'new').set('file:///cache/Print/Dad.pdf', 'old');
  expect(nameFile('file:///cache/Print/A3E8.pdf', 'Dad.pdf')).toBe('file:///cache/Print/Dad.pdf');
  expect([...mockDisk]).toEqual([['file:///cache/Print/Dad.pdf', 'new']]);
  expect(nameFile('file:///cache/Print/gone.pdf', 'Mom.pdf')).toBe('file:///cache/Print/gone.pdf');
});
