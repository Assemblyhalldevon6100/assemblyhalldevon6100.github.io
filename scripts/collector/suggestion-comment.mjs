#!/usr/bin/env node
// يحوّل نتيجة الفحص (SUGGEST_OUT) إلى ردّ عربي على صاحب الاقتراح.
//   node suggestion-comment.mjs <result.json> <comment.md>
// يكتب أيضاً "accepted=0|1" في GITHUB_OUTPUT.
import { readFileSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';

const [, , resultPath, outPath] = process.argv;
let r = { accepted: 0, reasons: ['تعذّر إتمام الفحص الآلي'] };
if (resultPath && existsSync(resultPath)) {
  try { r = JSON.parse(readFileSync(resultPath, 'utf8').replace(/^﻿/, '')); } catch { /* نبقي الرد العام */ }
}

// نصوص قادمة من صفحة أو زائر: نمنع المنشن والروابط والتنسيق من التأثير على الردّ
const safe = (s) => String(s ?? '').replace(/(https?:\/\/|www\.)\S*/gi, '[رابط محذوف]').replace(/[`@<>\[\]\r\n]+/g, ' ').slice(0, 220);

let md;
if (r.accepted > 0) {
  const items = (r.events || []).map((e) => `- **${safe(e.name)}** — ${safe(e.start)} إلى ${safe(e.end)} (${safe(e.city)})\n  > الدليل من الصفحة: \`${safe(e.evidence)}\``).join('\n');
  md = [
    'شكراً لك! ✅ تحقّقنا من الصفحة ووجدنا فيها:',
    '', items, '',
    r.approved
      ? 'الرابط من نطاق جهة سعودية رسمية، فستظهر الفعالية في الموقع خلال دقائق وتدخل التقويم.'
      : 'ستظهر الفعالية في الموقع خلال دقائق بوسم **«اقتراح زائر»**، وهي خارج التقويم و«أقرب فعالية» إلى أن يعتمد فريق الموقع المصدر.',
  ].join('\n');
} else if (r.duplicate) {
  const why = (r.reasons || []).filter(Boolean).map((x) => safe(x)).join(' ');
  md = `شكراً لك! ${why || 'هذا المنظّم مُتابَع لدينا أصلاً.'}\n\nتُحدَّث فعالياتنا أسبوعياً من المصادر الرسمية. إن كانت هناك فعالية أخرى لم تجدها فأرسلها لنا.`;
} else {
  const why = (r.reasons || []).filter(Boolean).map((x) => `- ${safe(x)}`).join('\n') || '- لم نجد في الصفحة فعالية بتاريخ مكتوب بوضوح (يوم وشهر وسنة).';
  md = [
    'شكراً لك. لم نتمكن من التحقق من هذا الاقتراح آلياً، فلم يُضف:',
    '', why, '',
    'أرسل رابط **صفحة المنظّم الرسمية** التي يظهر فيها تاريخ الفعالية كاملاً (اليوم والشهر والسنة) وسنفحصها من جديد.',
  ].join('\n');
}

writeFileSync(outPath || 'comment.md', md + '\n');
const gh = process.env.GITHUB_OUTPUT;
if (gh) appendFileSync(gh, `accepted=${r.accepted > 0 ? 1 : 0}\n`);
