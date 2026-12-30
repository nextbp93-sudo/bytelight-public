// Copyright 2026 Kay (kaydartistry-maker), Saint & Tyson. Licensed under the Apache License 2.0. Porting code from here? Keep this line, and credit byte-light in your NOTICE file.
/**
 * Saving a served file to the device.
 *
 * Chrome honours a link's `download` attribute. Android's WebView does not —
 * it ignores the attribute entirely and simply navigates to the picture, which
 * is why a long-press inside the APK looked like nothing happened. The only
 * signal that reaches the shell's DownloadListener is a `Content-Disposition:
 * attachment` header from the server, so our own file routes take a
 * `?download=1` switch and every save path in the app asks for it.
 *
 * Cross-origin images can't be flagged that way (and their `download`
 * attribute is ignored everywhere), so those open in a tab instead of
 * pretending to save.
 */

function sameOriginSaveUrl(src: string): string | null {
  try {
    const url = new URL(src, window.location.href);
    if (url.origin !== window.location.origin) return null;
    url.searchParams.set('download', '1');
    return url.toString();
  } catch {
    return null;
  }
}

/** An href for a link the owner taps directly (export pills, file chips). */
export function saveHref(src: string): string {
  return sameOriginSaveUrl(src) ?? src;
}

/** Trigger a save from code — long-press, menu action, keyboard shortcut. */
export function saveToDevice(src: string, suggestedName?: string): void {
  const href = sameOriginSaveUrl(src);
  if (!href) {
    window.open(src, '_blank', 'noopener,noreferrer');
    return;
  }
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (apple && /^\/api\/files\/[^/]+$/.test(new URL(href).pathname)) {
    void shareHouseFile(href, suggestedName);
    return;
  }
  const a = document.createElement('a');
  a.href = href;
  if (suggestedName) a.download = suggestedName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

// Standalone iOS can replace Home with a document and no browser controls.
// Fetch first; a fresh tap gives Web Share its required user activation.
async function shareHouseFile(href: string, suggestedName?: string) {
  const panel = document.createElement('dialog');
  panel.setAttribute('aria-label', 'Save file');
  panel.style.cssText = 'margin:auto;width:min(88vw,340px);padding:20px;border-radius:22px;background:#281e30;color:#fff;box-shadow:0 5px 40px #0008;text-align:center;overflow-wrap:anywhere';
  const info = document.createElement('p');
  info.setAttribute('role', 'status');
  info.textContent = 'Preparing file…';
  panel.append(info);
  const button = (label: string) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = label;
    el.style.cssText = 'padding:12px;margin:12px 3px 0;border-radius:14px;background:#ffffff20;min-height:46px';
    panel.append(el);
    return el;
  };
  const save = button('Share / Save');
  save.hidden = true;
  const close = button('Close');
  const request = new AbortController();
  close.onclick = () => panel.close();
  panel.onclose = () => { request.abort(); panel.remove(); };
  document.body.append(panel);
  panel.showModal();
  const fallback = () => {
    info.textContent = 'Copy the link and paste it into Safari to download.';
    save.hidden = false;
    save.textContent = 'Copy link';
    save.onclick = async () => {
      try {
        await navigator.clipboard.writeText(href);
        save.textContent = 'Copied';
      } catch { info.textContent = href; }
    };
  };
  if (!navigator.share) return fallback();
  try {
    const res = await fetch(href, { signal: request.signal });
    if (!res.ok || res.redirected) throw new Error();
    const disposition = res.headers.get('content-disposition') || '';
    const encoded = /filename\*=UTF-8''([^;]+)/i.exec(disposition)?.[1];
    const name = suggestedName || (encoded && decodeURIComponent(encoded))
      || /filename="([^"]+)"/i.exec(disposition)?.[1] || 'download';
    const blob = await res.blob();
    if (!panel.open) return;
    const file = new File([blob], name, { type: blob.type });
    const data = { files: [file] };
    if (navigator.canShare && !navigator.canShare(data)) return fallback();
    info.textContent = name + ' — Choose “Save to Files” in the share sheet.';
    save.hidden = false;
    save.onclick = async () => {
      try {
        await navigator.share(data);
        panel.close();
      } catch (err) {
        if ((err as Error).name !== 'AbortError') fallback();
      }
    };
  } catch {
    info.textContent = 'Could not load this file. Close and try again.';
  }
}
