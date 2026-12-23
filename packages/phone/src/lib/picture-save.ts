// iOS standalone can replace the entire app with a file preview with no Back.
export function isAppleTouch(ua = navigator.userAgent, touches = navigator.maxTouchPoints) {
  return /iPhone|iPad|iPod/i.test(ua) || (/Mac/i.test(ua) && touches > 1);
}

// A failed or unsupported share must leave the original in the viewer.
export async function sharePicture(src: string,
  nav: Partial<Pick<Navigator, 'share' | 'canShare'>> = navigator,
  get: (src: string) => Promise<Response> = fetch,
): Promise<boolean> {
  if (!nav.share) return false;
  try {
    const response = await get(src);
    if (!response.ok) return false;
    const blob = await response.blob();
    const ext = /^image\/(png|jpeg|webp|gif|heic|avif)$/i.exec(blob.type)?.[1];
    if (!ext) return false;
    const data = { files: [new File([blob], 'Bytelight.' + ext, { type: blob.type })] };
    if (nav.canShare && !nav.canShare(data)) return false;
    await nav.share(data);
    return true;
  } catch (err) {
    return err instanceof DOMException && err.name === 'AbortError';
  }
}
