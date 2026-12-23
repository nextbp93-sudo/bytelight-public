// Each private attachment has a 10 MiB ceiling. Parts arrive in pinned order.
export function joinWorkshopPack(parts: Uint8Array[]) {
  if (parts.length !== 2 || parts.some(part => !part?.length))
    throw new Error('Incomplete cottage download');
  const pack = new Uint8Array(parts[0].length + parts[1].length);
  pack.set(parts[0]);
  pack.set(parts[1], parts[0].length);
  return pack;
}
