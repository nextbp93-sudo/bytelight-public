// Rook shares the Bytelight host but keeps his own HTTPS origin. Deriving the
// host makes the launcher portable to another house; only the dedicated port
// is part of the deployment contract.
export function rookDenUrl(pageHref: string): string {
  const url = new URL(pageHref);
  url.port = '8443';
  url.pathname = '/';
  url.search = '';
  url.hash = '';
  return url.href;
}
