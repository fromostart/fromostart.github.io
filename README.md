# 刘琪的个人主页

[fromostart.github.io](https://fromostart.github.io/)

本地运行需 Node.js 22 或更新版本。

```sh
npm ci
npm run dev -- --hostname 127.0.0.1 --port 4174
```

中文随笔从 `NEXT_PUBLIC_WRITING_API_URL` 读取飞书正文。运行 `npm run sync:writing` 更新本地后备副本，来源在 `.private/writing-source.txt`。
