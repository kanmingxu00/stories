/**
 * A JPEG with everything but the picture taken out: no place, time, phone,
 * comment, hidden second picture or anything else its file may carry
 * (US-MEDIA-01). Saving a picture again already drops most of it; this makes
 * sure, whatever the phone's own code does.
 *
 * It works from a list of what to keep, so anything unknown goes. The picture
 * data is copied as it is. Throws for a file it can't follow to the end.
 */
export function stripJpegMetadata(file: ArrayBuffer): ArrayBuffer {
  const b = new Uint8Array(file);
  const broken = () => new Error('Not a complete JPEG');
  if (b[0] !== 0xff || b[1] !== SOI) throw broken();

  const kept: Uint8Array[] = [b.subarray(0, 2)];
  let i = 2;
  for (;;) {
    if (b[i] !== 0xff) throw broken();
    // Any number of FF may come before a marker.
    while (b[i + 1] === 0xff) i += 1;
    const marker = b[i + 1];
    if (marker === EOI) {
      // The first end is the end: some files carry another picture after it.
      kept.push(b.subarray(i, i + 2));
      return join(kept);
    }
    const end = i + 2 + ((b[i + 2] << 8) | b[i + 3]);
    // Also refuses markers that have no length, which don't belong here.
    if (marker === undefined || marker < 0xc0 || (marker >= 0xd0 && marker <= SOI) || !(end >= i + 4 && end <= b.length)) throw broken();
    if (isPicture(marker, b.subarray(i + 4, end))) kept.push(b.subarray(i, end));
    i = end;
    if (marker !== SOS) continue;
    // Picture data, up to the next marker. FF 00 is a plain FF; D0 to D7 only mark places in it.
    while (i < b.length && !(b[i] === 0xff && b[i + 1] !== 0x00 && !(b[i + 1] >= 0xd0 && b[i + 1] <= 0xd7))) i += 1;
    if (i >= b.length) throw broken();
    kept.push(b.subarray(end, i));
  }
}

const SOI = 0xd8;
const EOI = 0xd9;
const SOS = 0xda;

function isPicture(marker: number, data: Uint8Array): boolean {
  if (marker <= 0xcf) return true; // frame, Huffman tables
  if (marker === SOS || marker === 0xdb || marker === 0xdd) return true; // scan, quantisation tables, restart interval
  if (marker === 0xe0) return startsWith(data, 'JFIF\0'); // not JFXX, which is a small copy of the picture
  if (marker === 0xe2) return startsWith(data, 'ICC_PROFILE\0'); // its colours
  return marker === 0xee; // how its colours are stored (Adobe)
}

const startsWith = (data: Uint8Array, text: string) => [...text].every((c, n) => data[n] === c.charCodeAt(0));

function join(parts: Uint8Array[]): ArrayBuffer {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out.buffer;
}
