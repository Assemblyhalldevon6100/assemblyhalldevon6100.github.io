// وسيط إرسال الاقتراحات (Cloudflare Worker، مجاني).
// يستقبل {name, url} من الموقع وينشئ issue في المستودع، فيعمل مسار الفحص الآلي (suggestion.yml) كما هو.
// المتغيرات: GITHUB_TOKEN (Secret: صلاحية Issues: write على هذا المستودع فقط)، REPO، ALLOWED_ORIGIN.
// لا يُخزَّن أي شيء عن الزائر، والفحص الحقيقي للرابط يتم في الجامع لا هنا.

const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f#`]+/g, ' ').trim().slice(0, max);

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '';
    const cors = {
      'access-control-allow-origin': env.ALLOWED_ORIGIN,
      'access-control-allow-methods': 'POST, OPTIONS',
      'access-control-allow-headers': 'content-type',
      vary: 'origin',
    };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST' || origin !== env.ALLOWED_ORIGIN) return new Response('forbidden', { status: 403, headers: cors });

    let b;
    try { b = await req.json(); } catch { return new Response('bad request', { status: 400, headers: cors }); }
    if (b.website) return new Response('ok', { status: 200, headers: cors }); // فخ للبوتات: نتجاهل بصمت

    const name = clean(b.name, 80);
    const url = clean(b.url, 300);
    if (name.length < 3 || !/^https:\/\/[^\s]+$/.test(url)) return new Response('bad request', { status: 400, headers: cors });

    const res = await fetch(`https://api.github.com/repos/${env.REPO}/issues`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${env.GITHUB_TOKEN}`,
        accept: 'application/vnd.github+json',
        'user-agent': 'hr-events-suggest-relay',
        'content-type': 'application/json',
      },
      // نفس شكل نموذج GitHub حتى يقرأه parse-suggestion.mjs دون تعديل
      body: JSON.stringify({
        title: `اقتراح: ${name}`,
        labels: ['suggestion'],
        body: `### اسم الفعالية\n\n${name}\n\n### رابط صفحة المنظّم الرسمية (https)\n\n${url}\n`,
      }),
    });
    return new Response(res.ok ? 'ok' : 'upstream error', { status: res.ok ? 200 : 502, headers: cors });
  },
};
