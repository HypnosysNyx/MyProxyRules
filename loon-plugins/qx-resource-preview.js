// Loon port of chengkongyiban's qx-resource-preview.js.
(() => {
  const title = '预览QX一键导入资源';
  const escape = (text) => text.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);

  function readPayload(url) {
    const match = url.match(/^https:\/\/quantumult\.app\/x\/open-app\/add-resource\?remote-resource=(.+)$/);
    if (!match) throw new Error('缺少 remote-resource 参数。');
    const value = match[1];
    const payload = JSON.parse(value.startsWith('{') ? value : decodeURIComponent(value.split(/[&#]/, 1)[0]));
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new Error('资源参数格式错误。');
    }
    return payload;
  }

  function renderSection(entries, heading) {
    if (!Array.isArray(entries)) return '';
    const links = entries.filter((entry) => typeof entry === 'string')
      .map((entry) => entry.split(',', 1)[0].trim())
      .filter((url) => /^https?:\/\/[^\s<>"\\]+$/i.test(url));
    if (!links.length) return '';
    const items = links.map((link) => {
      const safe = escape(link);
      return `<li><a href="${safe}">${safe}</a></li>`;
    }).join('');
    return `<section><h2>${heading}</h2><ul>${items}</ul></section>`;
  }

  let content;
  try {
    const payload = readPayload($request.url);
    content = renderSection(payload.filter_remote, '分流链接') +
      renderSection(payload.rewrite_remote, '重写链接');
    if (!content) throw new Error('没有可预览的分流或重写链接。');
  } catch (error) {
    content = `<p>预览失败。${escape(error instanceof SyntaxError || error instanceof URIError ? '资源参数格式错误。' : error.message)}</p>` +
      '<p>请复制原导入链接并<a href="https://t.me/zhangpeifu">联系作者</a>。</p>';
  }

  const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title><style>body{font:1rem/1.6 -apple-system,sans-serif;max-width:48rem;margin:2rem auto;padding:0 1rem}li{overflow-wrap:anywhere;margin:.5rem 0}</style></head>
<body><main><h1>${title}</h1>${content}</main></body></html>`;
  $done({ response: { status: 200, headers: {
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
  }, body: html } });
})();
