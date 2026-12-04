const FEISHU_API = 'https://open.feishu.cn/open-apis';
const RESPONSE_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

let cachedToken;

async function postFeishu(path, body, token) {
  const response = await fetch(FEISHU_API + path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  const result = await response.json();
  if (!response.ok || result.code !== 0) throw new Error('Feishu request failed');
  return result;
}

async function getToken(env) {
  if (cachedToken?.expiresAt > Date.now()) return cachedToken.value;
  const result = await postFeishu('/auth/v3/tenant_access_token/internal', {
    app_id: env.FEISHU_APP_ID,
    app_secret: env.FEISHU_APP_SECRET,
  });
  if (!result.tenant_access_token || !Number.isFinite(result.expire)) {
    throw new Error('Feishu did not return an app token');
  }
  cachedToken = {
    value: result.tenant_access_token,
    expiresAt: Date.now() + Math.max(0, result.expire - 60) * 1000,
  };
  return cachedToken.value;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/writing' || url.search) {
      return new Response(null, { status: 404, headers: RESPONSE_HEADERS });
    }
    if (request.method !== 'GET') {
      return new Response(null, { status: 405, headers: { ...RESPONSE_HEADERS, Allow: 'GET' } });
    }
    if (!env.FEISHU_APP_ID || !env.FEISHU_APP_SECRET || !/^[A-Za-z0-9]+$/.test(env.FEISHU_DOCUMENT_ID || '')) {
      return new Response(null, { status: 503, headers: RESPONSE_HEADERS });
    }

    try {
      const token = await getToken(env);
      // Same Markdown export endpoint as lark-cli docs +fetch. Publish only the document content.
      const { data } = await postFeishu(`/docs_ai/v1/documents/${env.FEISHU_DOCUMENT_ID}/fetch`, {
        format: 'markdown',
      }, token);
      const markdown = data?.document?.content;
      if (typeof markdown !== 'string' || !markdown.trim()) throw new Error('Empty document');
      return Response.json({ markdown }, { headers: RESPONSE_HEADERS });
    } catch {
      cachedToken = undefined;
      return new Response(null, { status: 502, headers: RESPONSE_HEADERS });
    }
  },
};
