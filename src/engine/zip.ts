const T = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 })
const crc = (b: Uint8Array) => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0 }
/** Uncompressed zip, enough for a small Cargo exercise. */
export function zip(files: Record<string, string>): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder(), parts: Uint8Array[] = [], dir: Uint8Array[] = []; let off = 0
  for (const [name, text] of Object.entries(files)) {
    const n = enc.encode(name), d = enc.encode(text), h = new DataView(new ArrayBuffer(26))
    h.setUint16(0, 20, true); h.setUint16(2, 0x800, true); h.setUint16(8, 0x21, true); h.setUint32(10, crc(d), true); h.setUint32(14, d.length, true); h.setUint32(18, d.length, true); h.setUint16(22, n.length, true)
    const H = new Uint8Array(h.buffer)
    const local = Uint8Array.from([0x50, 0x4b, 3, 4, ...H, ...n, ...d]), tail = new DataView(new ArrayBuffer(14)); tail.setUint32(10, off, true)
    dir.push(Uint8Array.from([0x50, 0x4b, 1, 2, 20, 0, ...H, ...new Uint8Array(tail.buffer), ...n])); parts.push(local); off += local.length
  }
  const size = dir.reduce((s, d) => s + d.length, 0), e = new DataView(new ArrayBuffer(22))
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, dir.length, true); e.setUint16(10, dir.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true)
  const out = new Uint8Array(off + size + 22); let p = 0
  for (const x of [...parts, ...dir, new Uint8Array(e.buffer)]) { out.set(x, p); p += x.length }
  return out
}
