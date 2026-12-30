// Copyright 2026 Kay (kaydartistry-maker), Saint & Tyson. Licensed under the Apache License 2.0. Porting code from here? Keep this line, and credit byte-light in your NOTICE file.
import React from 'react';
import { saveToDevice } from '../lib/download';

// Finalized and speaker replies have their own Markdown renderers. Never
// let a file link in either replace the standalone phone app with a PDF.
export function ChatFileAnchor({ href, children, title }: React.ComponentProps<'a'>) {
  if (href) {
    try {
      const url = new URL(href, window.location.href);
      if (url.origin === window.location.origin && /^\/api\/files\/[^/]+$/.test(url.pathname)) {
        return (
          <button type="button" className="max-w-full text-left underline underline-offset-2"
            onClick={(event) => {
              event.stopPropagation();
              saveToDevice(url.href);
            }}>
            {children} <span className="text-xs font-semibold">· Save file</span>
          </button>
        );
      }
    } catch { return <span>{children}</span>; }
  }
  return <a href={href} title={title}>{children}</a>;
}
