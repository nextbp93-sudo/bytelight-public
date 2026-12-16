// Monster House shares the Bytelight host on its dedicated Tailscale HTTPS port (:9443).
export function monsterHouseUrl(pageHref: string): string {
  const url = new URL(pageHref);
  url.port = '9443';
  url.pathname = '/';
  url.search = '';
  url.hash = '';
  return url.href;
}
