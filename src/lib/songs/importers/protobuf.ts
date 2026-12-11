/**
 * Lector mínimo del formato binario de Protocol Buffers (sin esquema).
 * Devuelve los campos de un mensaje; los de tipo "longitud" se pueden volver a
 * leer como submensaje o como texto. Alcanza para ProPresenter 7.
 */
export interface PbField {
  no: number;
  wire: number;
  /** varint / fixed como número (puede perder precisión en 64 bits; no importa acá). */
  num?: number;
  bytes?: Uint8Array;
}

function varint(buf: Uint8Array, pos: number): [number, number] {
  let result = 0;
  let shift = 0;
  let b: number;
  do {
    if (pos >= buf.length) throw new Error("pb: fin inesperado");
    b = buf[pos++];
    result += (b & 0x7f) * 2 ** shift;
    shift += 7;
  } while (b & 0x80 && shift < 70);
  return [result, pos];
}

export function readMessage(buf: Uint8Array): PbField[] {
  const out: PbField[] = [];
  let pos = 0;
  while (pos < buf.length) {
    let key: number;
    [key, pos] = varint(buf, pos);
    const no = Math.floor(key / 8);
    const wire = key & 7;
    if (no === 0) throw new Error("pb: campo 0");
    if (wire === 0) {
      let v: number;
      [v, pos] = varint(buf, pos);
      out.push({ no, wire, num: v });
    } else if (wire === 1) {
      if (pos + 8 > buf.length) throw new Error("pb: fin inesperado");
      out.push({ no, wire, num: new DataView(buf.buffer, buf.byteOffset + pos, 8).getFloat64(0, true) });
      pos += 8;
    } else if (wire === 2) {
      let len: number;
      [len, pos] = varint(buf, pos);
      if (pos + len > buf.length) throw new Error("pb: largo inválido");
      out.push({ no, wire, bytes: buf.subarray(pos, pos + len) });
      pos += len;
    } else if (wire === 5) {
      if (pos + 4 > buf.length) throw new Error("pb: fin inesperado");
      out.push({ no, wire, num: new DataView(buf.buffer, buf.byteOffset + pos, 4).getFloat32(0, true) });
      pos += 4;
    } else {
      throw new Error(`pb: tipo ${wire} no soportado`);
    }
  }
  return out;
}

/** Intenta leer como submensaje; null si no es un mensaje válido. */
export function tryMessage(bytes: Uint8Array | undefined): PbField[] | null {
  if (!bytes || bytes.length === 0) return bytes ? [] : null;
  try {
    return readMessage(bytes);
  } catch {
    return null;
  }
}

const dec = new TextDecoder("utf-8", { fatal: false });
export const str = (f: PbField | undefined): string => (f?.bytes ? dec.decode(f.bytes) : "");
export const get = (m: PbField[], no: number) => m.find((f) => f.no === no);
export const all = (m: PbField[], no: number) => m.filter((f) => f.no === no);

/** Recorre todo el árbol y junta los textos RTF ("{\rtf…") en orden. */
export function collectRtf(m: PbField[], out: string[] = [], depth = 0): string[] {
  if (depth > 40) return out;
  for (const f of m) {
    if (!f.bytes) continue;
    if (f.bytes.length > 5 && f.bytes[0] === 0x7b && f.bytes[1] === 0x5c && f.bytes[2] === 0x72 && f.bytes[3] === 0x74 && f.bytes[4] === 0x66) {
      out.push(dec.decode(f.bytes));
      continue;
    }
    const sub = tryMessage(f.bytes);
    if (sub && sub.length) collectRtf(sub, out, depth + 1);
  }
  return out;
}

/** Escritor mínimo (solo para armar archivos de prueba). */
export class PbWriter {
  private parts: number[] = [];
  private v(n: number) {
    while (n > 0x7f) {
      this.parts.push((n & 0x7f) | 0x80);
      n = Math.floor(n / 128);
    }
    this.parts.push(n);
  }
  uint(no: number, n: number) {
    this.v(no * 8);
    this.v(n);
    return this;
  }
  bytes(no: number, b: Uint8Array) {
    this.v(no * 8 + 2);
    this.v(b.length);
    for (const x of b) this.parts.push(x);
    return this;
  }
  string(no: number, s: string) {
    return this.bytes(no, new TextEncoder().encode(s));
  }
  msg(no: number, w: PbWriter) {
    return this.bytes(no, w.finish());
  }
  finish() {
    return Uint8Array.from(this.parts);
  }
}
