'use client';

import { useEffect, useState } from 'react';
import TextPage from './TextPage';
import type { TextPageConfig } from '@/types/page';

const apiUrl = process.env.NEXT_PUBLIC_WRITING_API_URL;

export default function LiveWritingPage({ config, content, siteTitle }: {
  config: TextPageConfig;
  content: string;
  siteTitle: string;
}) {
  const [live, setLive] = useState<{ title: string; content: string }>();

  useEffect(() => {
    if (!apiUrl) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 18000);

    fetch(apiUrl, { cache: 'no-store', credentials: 'omit', signal: controller.signal })
      .then(async response => {
        if (!response.ok) return;
        const { markdown } = await response.json();
        if (typeof markdown !== 'string' || !markdown.trim()) return;
        const source = markdown.replace(/^\uFEFF/, '').trimStart();
        const heading = /^# ([^\r\n]+)(?:\r?\n|$)/.exec(source);
        setLive({
          title: heading?.[1].trim() || config.title,
          content: heading ? source.slice(heading[0].length).trimStart() : source,
        });
      })
      .catch(() => { /* Keep the last published copy if Feishu is unavailable. */ })
      .finally(() => window.clearTimeout(timeout));

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [config.title]);

  useEffect(() => {
    if (live) document.title = `${live.title} | ${siteTitle}`;
  }, [live, siteTitle]);

  return <TextPage config={live ? { ...config, title: live.title } : config} content={live?.content ?? content} />;
}
