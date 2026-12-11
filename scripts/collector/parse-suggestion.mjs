#!/usr/bin/env node
// يقرأ نص الـ issue (من متغير ISSUE_BODY، لا من سطر الأوامر، لتجنّب حقن الأوامر)
// ويكتب name و url في GITHUB_OUTPUT كسطر واحد لكل منهما.
import { appendFileSync } from 'node:fs';

const body = String(process.env.ISSUE_BODY || '');
// شكل نماذج GitHub:  ### عنوان الحقل \n\n القيمة
const parts = body.split(/^###\s.*$/m).slice(1).map((s) => s.trim());
const clean = (s, max) => String(s || '').split(/\r?\n/)[0].replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
const name = clean(parts[0], 80);
const url = clean(parts[1], 300);

const out = process.env.GITHUB_OUTPUT;
const text = `name=${name}\nurl=${url}\n`;
if (out) appendFileSync(out, text); else process.stdout.write(text);
