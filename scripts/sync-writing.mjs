import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const sourceFile = new URL('../.private/writing-source.txt', import.meta.url);
const outputFile = fileURLToPath(new URL('../content/随笔.md', import.meta.url));

try {
  if (process.argv.length !== 2) throw new Error('运行 npm run sync:writing 即可。');
  const source = new URL(readFileSync(sourceFile, 'utf8').trim());
  if (
    !/^https:\/\/(?:[a-z0-9-]+\.)?feishu\.cn$/.test(source.origin) ||
    !/^\/(?:wiki|docx)\/[a-zA-Z0-9]+\/?$/.test(source.pathname)
  ) {
    throw new Error('请在 .private/writing-source.txt 中填写一篇飞书 Wiki 或文档的链接。');
  }

  const args = ['docs', '+fetch', '--as', 'user', '--doc', source.origin + source.pathname, '--doc-format', 'markdown'];
  const cli = process.platform === 'win32' ? 'cmd.exe' : 'lark-cli';
  const cliArgs = process.platform === 'win32' ? ['/d', '/c', 'lark-cli', ...args] : args;
  const response = JSON.parse(execFileSync(cli, cliArgs, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 60000,
    maxBuffer: 8 * 1024 * 1024,
    windowsHide: true,
  }));
  const document = response.data?.document;
  const markdown = typeof document?.content === 'string' ? document.content.trim() : '';
  if (!response.ok || !/^# [^\n]+\n+\S/.test(markdown)) {
    throw new Error('飞书未返回带标题和正文的 Markdown。');
  }

  const updated = markdown + '\n';
  if (readFileSync(outputFile, 'utf8') === updated) {
    console.log(`中文随笔已是飞书版本 ${document.revision_id}。`);
  } else {
    const temporaryFile = `${outputFile}.${randomUUID()}.tmp`;
    try {
      writeFileSync(temporaryFile, updated, { encoding: 'utf8', flag: 'wx' });
      renameSync(temporaryFile, outputFile);
    } finally {
      rmSync(temporaryFile, { force: true });
    }
    console.log(`已同步飞书版本 ${document.revision_id} 至中文随笔。`);
  }
} catch (error) {
  console.error(error.code === 'ENOENT'
    ? '请确认已安装 lark-cli，并已填写 .private/writing-source.txt。'
    : error.status != null
      ? '飞书读取失败。请检查 lark-cli 的登录状态和文档访问权限。'
      : error.message);
  process.exitCode = 1;
}
