/**
 * A minimal ZIP writer. Files are stored without compression: the pieces are
 * already compressed images, so deflating them again would gain almost nothing.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export interface ZipEntry {
  name: string;
  blob: Blob;
}

/** Date and time in the MS-DOS format ZIP uses. */
function dosDateTime(date: Date) {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const day = ((Math.max(1980, date.getFullYear()) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time, day };
}

const UTF8_NAMES = 1 << 11;

const MAX_BYTES = 2 ** 32 - 1;

/**
 * Build a ZIP around the files themselves. Only one is read into memory at a
 * time, for its checksum, so a large batch doesn't need room for every copy.
 */
export async function zipBlobs(entries: ZipEntry[], date = new Date()): Promise<Blob> {
  const total = entries.reduce((sum, e) => sum + e.blob.size + 1000, 0); // Room for headers and names
  if (total > MAX_BYTES) throw new Error('The ZIP would be too big. Download fewer images at a time.');

  const { time, day } = dosDateTime(date);
  const parts: BlobPart[] = [];
  const central: BlobPart[] = [];
  let at = 0;
  let centralSize = 0;

  for (const { name, blob } of entries) {
    const nameBytes = new TextEncoder().encode(name);
    const crc = crc32(new Uint8Array(await blob.arrayBuffer()));

    // The fields local and central headers share, from "version needed" to the name length.
    const common = (view: DataView, offset: number) => {
      view.setUint16(offset, 20, true);
      view.setUint16(offset + 2, UTF8_NAMES, true);
      view.setUint16(offset + 4, 0, true); // stored
      view.setUint16(offset + 6, time, true);
      view.setUint16(offset + 8, day, true);
      view.setUint32(offset + 10, crc, true);
      view.setUint32(offset + 14, blob.size, true);
      view.setUint32(offset + 18, blob.size, true);
      view.setUint16(offset + 22, nameBytes.length, true);
    };

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    common(local, 4);
    parts.push(local.buffer as ArrayBuffer, nameBytes, blob);

    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true); // made by
    common(entry, 6);
    entry.setUint32(42, at, true);
    central.push(entry.buffer as ArrayBuffer, nameBytes);

    at += 30 + nameBytes.length + blob.size;
    centralSize += 46 + nameBytes.length;
  }

  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, at, true);
  return new Blob([...parts, ...central, end.buffer as ArrayBuffer], { type: 'application/zip' });
}
