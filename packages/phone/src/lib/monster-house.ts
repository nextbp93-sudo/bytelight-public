// Monster House shares the Bytelight host on its dedicated Tailscale HTTPS port (:9443).
export function monsterHouseUrl(pageHref: string): string {
  const url = new URL(pageHref);
  url.port = '9443';
  url.pathname = '/';
  // Use a new entry URL for the glass release; iOS can restore the old document across launches.
  url.search = '?room=1dd5fe1';
  url.hash = '';
  return url.href;
}
