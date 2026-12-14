import type { PointsFile } from './map-types';

/**
 * points.bin: the map's pins in a compact binary form, about a quarter smaller
 * than points.json once compressed and with no 11 MB JSON.parse on the phone.
 *
 *   bytes 0-3   "MTNP"
 *   byte  4     format version (1)
 *   bytes 5-7   unused
 *   bytes 8-11  header length (uint32, little-endian)
 *   header      UTF-8 JSON: everything in PointsFile except the columns, plus
 *               the byte length of each column, in COLUMNS order
 *   columns     one after another:
 *     x, y  longitude and latitude × 100,000, as zigzag varint deltas (pins are
 *           stored in spatial order, so neighbours differ by little)
 *     b     budget in budgetUnit pesos, varint
 *     g     progress × 10, uint16
 *     s c f status, category and flag bits, one byte each
 *     r v   region and province index + 1 (0 = none): one byte, two bytes
 *     i     contract ids, UTF-8, one per line
 *
 * Decoding gives back exactly the numbers points.json held (5 decimal places,
 * progress to 0.1), so clusters and their ids come out the same.
 *
 * It is served gzipped as points.bin.gz and unpacked in the map's worker:
 * hosts leave binary files uncompressed, and Vercel's own Brotli for the old
 * JSON came to 2.6 MB against 1.9 MB here.
 */

const MAGIC = 'MTNP';
const VERSION = 1;
const COLUMNS = ['x', 'y', 'b', 'g', 's', 'c', 'f', 'r', 'v', 'i'] as const;
type Column = (typeof COLUMNS)[number];

type PointsHeader = Omit<PointsFile, Column> & { columns: Record<Column, number> };

class Writer {
  private buf = new Uint8Array(1 << 16);
  length = 0;
  private grow(n: number) {
    if (this.length + n <= this.buf.length) return;
    let size = this.buf.length * 2;
    while (size < this.length + n) size *= 2;
    const next = new Uint8Array(size);
    next.set(this.buf.subarray(0, this.length));
    this.buf = next;
  }
  byte(v: number) {
    this.grow(1);
    this.buf[this.length++] = v;
  }
  uint16(v: number) {
    this.byte(v & 0xff);
    this.byte((v >>> 8) & 0xff);
  }
  /** Unsigned varint; safe for any integer up to 2^53. */
  varint(v: number) {
    while (v >= 0x80) {
      this.byte((v % 0x80) | 0x80);
      v = Math.floor(v / 0x80);
    }
    this.byte(v);
  }
  bytes(b: Uint8Array) {
    this.grow(b.length);
    this.buf.set(b, this.length);
    this.length += b.length;
  }
  result() {
    return this.buf.slice(0, this.length);
  }
}

const zigzag = (v: number) => (v < 0 ? -v * 2 - 1 : v * 2);
const unzigzag = (v: number) => (v % 2 ? -(v + 1) / 2 : v / 2);
const fixed5 = (v: number) => Math.round(v * 1e5);

function column(name: Column, file: PointsFile): Uint8Array {
  const w = new Writer();
  const n = file.count;
  switch (name) {
    case 'x':
    case 'y': {
      let prev = 0;
      for (let k = 0; k < n; k++) {
        const q = fixed5(file[name][k]);
        w.varint(zigzag(q - prev));
        prev = q;
      }
      break;
    }
    case 'b':
      for (let k = 0; k < n; k++) w.varint(Math.max(0, Math.round(file.b[k] || 0)));
      break;
    case 'g':
      for (let k = 0; k < n; k++) w.uint16(Math.round((file.g[k] || 0) * 10));
      break;
    case 's':
    case 'c':
    case 'f':
      for (let k = 0; k < n; k++) w.byte(file[name][k] & 0xff);
      break;
    case 'r':
      for (let k = 0; k < n; k++) w.byte(file.r[k] + 1);
      break;
    case 'v':
      for (let k = 0; k < n; k++) w.uint16(file.v[k] + 1);
      break;
    case 'i':
      w.bytes(new TextEncoder().encode(file.i.join('\n')));
      break;
  }
  return w.result();
}

export function encodePointsBin(file: PointsFile): Uint8Array {
  const cols = COLUMNS.map((name) => column(name, file));
  const rest = { ...file } as Partial<PointsFile>;
  for (const name of COLUMNS) delete rest[name];
  const header: PointsHeader = {
    ...(rest as Omit<PointsFile, Column>),
    columns: Object.fromEntries(COLUMNS.map((name, j) => [name, cols[j].length])) as Record<Column, number>,
  };
  const headerBytes = new TextEncoder().encode(JSON.stringify(header));
  const out = new Writer();
  for (const ch of MAGIC) out.byte(ch.charCodeAt(0));
  out.byte(VERSION);
  out.byte(0);
  out.byte(0);
  out.byte(0);
  const len = headerBytes.length;
  out.byte(len & 0xff);
  out.byte((len >>> 8) & 0xff);
  out.byte((len >>> 16) & 0xff);
  out.byte((len >>> 24) & 0xff);
  out.bytes(headerBytes);
  for (const c of cols) out.bytes(c);
  return out.result();
}

/** Just the header (metadata, counts), without decoding the columns. */
export function readPointsHeader(data: ArrayBuffer | Uint8Array): { header: PointsHeader; columnsAt: number } {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (magic !== MAGIC) throw new Error('Not a points.bin file');
  if (bytes[4] !== VERSION) throw new Error(`Unsupported points.bin version ${bytes[4]}`);
  const len = bytes[8] | (bytes[9] << 8) | (bytes[10] << 16) | (bytes[11] * 0x1000000);
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(12, 12 + len))) as PointsHeader;
  return { header, columnsAt: 12 + len };
}

export function decodePointsBin(data: ArrayBuffer | Uint8Array): PointsFile {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const { header, columnsAt } = readPointsHeader(bytes);
  const n = header.count;
  const out: Record<string, unknown> = { ...header };
  delete out.columns;

  let at = columnsAt;
  for (const name of COLUMNS) {
    const end = at + header.columns[name];
    const view = bytes.subarray(at, end);
    let p = 0;
    const varint = () => {
      let v = 0;
      let mul = 1;
      for (;;) {
        const b = view[p++];
        v += (b & 0x7f) * mul;
        if (b < 0x80) return v;
        mul *= 0x80;
      }
    };
    switch (name) {
      case 'x':
      case 'y': {
        const col = new Array<number>(n);
        let q = 0;
        for (let k = 0; k < n; k++) {
          q += unzigzag(varint());
          col[k] = q / 1e5;
        }
        out[name] = col;
        break;
      }
      case 'b': {
        const col = new Array<number>(n);
        for (let k = 0; k < n; k++) col[k] = varint();
        out.b = col;
        break;
      }
      case 'g': {
        const col = new Array<number>(n);
        for (let k = 0; k < n; k++) col[k] = (view[2 * k] | (view[2 * k + 1] << 8)) / 10;
        out.g = col;
        break;
      }
      case 's':
      case 'c':
      case 'f':
        out[name] = Array.from(view);
        break;
      case 'r':
        out.r = Array.from(view, (v) => v - 1);
        break;
      case 'v': {
        const col = new Array<number>(n);
        for (let k = 0; k < n; k++) col[k] = (view[2 * k] | (view[2 * k + 1] << 8)) - 1;
        out.v = col;
        break;
      }
      case 'i':
        out.i = n ? new TextDecoder().decode(view).split('\n') : [];
        break;
    }
    at = end;
  }
  return out as unknown as PointsFile;
}

/** Unpacks points.bin.gz: the browser's own gzip, or fflate where that is missing (iOS before 16.4). */
export async function gunzipPoints(data: ArrayBuffer): Promise<Uint8Array> {
  const bytes = new Uint8Array(data);
  // Already unpacked (a host sent it with Content-Encoding: gzip): nothing to do.
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  if (typeof DecompressionStream !== 'undefined') {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  const { gunzipSync } = await import('fflate');
  return gunzipSync(bytes);
}
