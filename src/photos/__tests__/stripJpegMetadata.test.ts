import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { stripJpegMetadata } from '../stripJpegMetadata';

// US-MEDIA-01: where and when a photo was taken never leaves the phone.

const read = (name: string) => readFileSync(join(__dirname, '../../../e2e/fixtures', name));
const buffer = (b: Buffer): ArrayBuffer => new Uint8Array(b).buffer;
const strip = (b: Buffer) => Buffer.from(stripJpegMetadata(buffer(b)));
const segment = (marker: number, data: Buffer | string) => {
  const d = Buffer.from(data as string, 'latin1');
  return Buffer.concat([Buffer.from([0xff, marker, (d.length + 2) >> 8, (d.length + 2) & 0xff]), d]);
};
const SOI = Buffer.from([0xff, 0xd8]);
const EOI = Buffer.from([0xff, 0xd9]);
/** A small file with the parts named, in order. Not a real picture, but its data has every kind of FF. */
const scan = Buffer.concat([segment(0xda, '\x01\x01\0\0\x3f\0'), Buffer.from([1, 0xff, 0x00, 2, 0xff, 0xd0, 3, 0xff, 0xd7, 4])]);
const icc = segment(0xe2, 'ICC_PROFILE\0\x01\x01 sRGB');
const file = (...parts: Buffer[]) => Buffer.concat([SOI, ...parts]);

const lake = read('lake.jpg');
const TRACES = ['Exif', 'GPS', 'http://ns.adobe.com', 'Photoshop', 'Pretend Phone', 'Pretend Town', 'Taken at the lake'];

describe('US-MEDIA-01: a photo loses everything but its picture', () => {
  it('US-MEDIA-01: the place, the phone, the city and the comment are gone', () => {
    TRACES.forEach((trace) => expect(lake.includes(trace)).toBe(true)); // the fixture really has them
    const out = strip(lake);
    TRACES.forEach((trace) => expect(out.includes(trace)).toBe(false));
  });

  it('US-MEDIA-01: the picture itself is byte for byte the same', () => {
    const out = strip(lake);
    const from = (b: Buffer) => b.subarray(b.indexOf(Buffer.from([0xff, 0xda])));
    expect(from(out).equals(from(lake))).toBe(true);
    expect(out.subarray(0, 2)).toEqual(SOI);
    expect(out.subarray(-2)).toEqual(EOI);
  });

  it('US-MEDIA-01: doing it twice changes nothing', () => {
    expect(strip(strip(lake)).equals(strip(lake))).toBe(true);
  });

  it('US-MEDIA-01: colours are kept; a depth map, a small copy and unknown parts are not', () => {
    const tables = Buffer.concat([segment(0xdb, 'q'), segment(0xc0, 'frame'), segment(0xc4, 'h'), segment(0xdd, 'rr')]);
    const jfif = segment(0xe0, 'JFIF\0 1.1');
    const adobe = segment(0xee, 'Adobe');
    const out = strip(
      file(jfif, segment(0xe0, 'JFXX\0 small copy'), segment(0xe2, 'MPF\0 second picture'), icc, segment(0xeb, 'JP depth'), adobe, segment(0xf7, '?'), tables, scan, EOI),
    );
    expect(out.equals(file(jfif, icc, adobe, tables, scan, EOI))).toBe(true);
  });

  it('US-MEDIA-01: a place hidden between two scans or after the end is gone too', () => {
    const exif = segment(0xe1, 'Exif\0\0 somewhere');
    const second = Buffer.concat([SOI, exif, scan, EOI]);
    expect(strip(file(icc, scan, exif, segment(0xc4, 'h'), scan, EOI, second)).equals(file(icc, scan, segment(0xc4, 'h'), scan, EOI))).toBe(true);
  });

  it('US-MEDIA-01: extra FF bytes before a part are understood', () => {
    const fill = Buffer.from([0xff, 0xff]);
    expect(strip(file(fill, segment(0xe1, 'Exif'), fill, icc, scan, fill, EOI)).equals(file(icc, scan, EOI))).toBe(true);
  });

  it.each([
    ['nothing', Buffer.alloc(0)],
    ['a PNG', Buffer.from('\x89PNG\r\n\x1a\n', 'latin1')],
    ['only the start', SOI],
    ['no end', file(icc, scan)],
    ['cut in the picture', lake.subarray(0, lake.length - 2)],
    ['cut in a part', lake.subarray(0, 60)],
    ['a part longer than the file', file(Buffer.from([0xff, 0xe2, 0xff, 0xff, 1]))],
    ['a part with an impossible length', file(Buffer.from([0xff, 0xdb, 0, 0]), scan, EOI)],
    ['junk between parts', file(Buffer.from([7]), scan, EOI)],
  ])('US-MEDIA-01: %s is refused', (_, bytes) => {
    expect(() => stripJpegMetadata(buffer(bytes as Buffer))).toThrow('Not a complete JPEG');
  });
});
