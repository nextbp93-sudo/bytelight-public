// Each private attachment has a 10 MiB ceiling. Parts arrive in pinned order.
export function joinWorkshopPack(parts: Uint8Array[], expected: 2 | 4 = 4) {
  if (parts.length !== expected || parts.some(part => !part?.length))
    throw new Error('Incomplete cottage download');
  const pack = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    pack.set(part, offset);
    offset += part.length;
  }
  return pack;
}
