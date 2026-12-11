import { REGIONS, STATUSES, TYPES, type HREvent } from './events';

const CRLF = '\r\n';
const enc = new TextEncoder();

function esc(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

// الطي حسب البايتات (الحد 75 بايت للسطر) مع عدم كسر حرف UTF-8 في المنتصف
function fold(line: string): string {
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (bytes + b > 75) {
      out.push(cur);
      cur = ' ';
      bytes = 1;
    }
    cur += ch;
    bytes += b;
  }
  out.push(cur);
  return out.join(CRLF);
}

const compact = (iso: string) => iso.replaceAll('-', '');

function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

// رقم النسخة يزيد كلما تحدّث تاريخ آخر تحقق، فيفهم التقويم أن التغيير تعديل لنفس الفعالية
function sequence(lastVerified: string): number {
  const [y, m, d] = lastVerified.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

function vevent(e: HREvent, domain: string, siteUrl: string): string[] {
  const prefix = e.status === 'tentative' ? '(مبدئي) ' : e.status === 'postponed' ? '(مؤجل) ' : '';
  const desc = [
    `النوع: ${TYPES[e.type]}`,
    `الحالة: ${STATUSES[e.status]}`,
    e.organizer ? `الجهة المنظمة: ${e.organizer}` : '',
    e.official_url ? `الموقع الرسمي: ${e.official_url}` : '',
    `آخر تحقق من التاريخ: ${e.last_verified}`,
    e.demo ? 'تنبيه: هذه فعالية تجريبية وليست موعداً رسمياً.' : '',
  ]
    .filter(Boolean)
    .join('\n');
  const location = [e.venue, e.city].filter(Boolean).join('، ');
  const status = e.status === 'cancelled' ? 'CANCELLED' : e.status === 'confirmed' ? 'CONFIRMED' : 'TENTATIVE';

  return [
    'BEGIN:VEVENT',
    `UID:${e.id}@${domain}`,
    `DTSTAMP:${compact(e.last_verified)}T000000Z`,
    `LAST-MODIFIED:${compact(e.last_verified)}T000000Z`,
    `SEQUENCE:${sequence(e.last_verified)}`,
    `SUMMARY:${esc(prefix + e.name_ar)}`,
    `DTSTART;VALUE=DATE:${compact(e.start)}`,
    `DTEND;VALUE=DATE:${compact(addDays(e.end, 1))}`, // نهاية حصرية في ICS
    `LOCATION:${esc(location)}`,
    `DESCRIPTION:${esc(desc)}`,
    `URL:${e.official_url ?? siteUrl}`,
    `STATUS:${status}`,
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc('تذكير: ' + e.name_ar)}`,
    'TRIGGER:-P1D',
    'END:VALARM',
    'END:VEVENT',
  ];
}

export function buildCalendar(list: HREvent[], calName: string, site: URL | string | undefined): string {
  const siteUrl = String(site ?? 'http://localhost:4321').replace(/\/$/, '');
  const domain = new URL(siteUrl).hostname;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//HR Events SA//AR//',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(calName)}`,
    'X-WR-TIMEZONE:Asia/Riyadh',
    'REFRESH-INTERVAL;VALUE=DURATION:PT12H',
    'X-PUBLISHED-TTL:PT12H',
    ...list.flatMap((e) => vevent(e, domain, siteUrl)),
    'END:VCALENDAR',
  ];
  return lines.map(fold).join(CRLF) + CRLF;
}

export const calendarName = (regionId?: keyof typeof REGIONS) =>
  regionId ? `فعاليات HR – ${REGIONS[regionId]}` : 'فعاليات الموارد البشرية في السعودية';

export const ICS_HEADERS = {
  'Content-Type': 'text/calendar; charset=utf-8',
  'Cache-Control': 'public, max-age=3600',
};
