import raw from '../data/events.json';
import cities from '../data/cities.json';

export type EventType = 'exhibition' | 'conference' | 'career_fair' | 'workshop';
export type EventStatus = 'confirmed' | 'tentative' | 'postponed' | 'cancelled';
export type RegionId = 'central' | 'western' | 'eastern' | 'southern' | 'northern';

export interface RawEvent {
  id: string;
  demo?: boolean;
  name_ar: string;
  name_en?: string;
  type: EventType;
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD
  city: string;
  venue?: string | null;
  organizer?: string | null;
  official_url: string | null;
  source_url: string | null;
  last_verified: string; // YYYY-MM-DD
  status: EventStatus;
  // حقول يضيفها الجامع الآلي
  origin?: 'auto' | 'manual';
  source_id?: string;
  evidence?: string; // الجملة الحرفية من المصدر التي تحتوي التاريخ
  note?: string; // مثل: تعارض بين صفحتين رسميتين
  unverified?: boolean; // أُدخلت يدوياً ولم يمكن قراءة صفحة المنظّم آلياً
  suggested?: boolean; // اقتراح زائر لم يُعتمد: يظهر بوسم، ويُستثنى من التقويم وأقرب فعالية
}

export interface HREvent extends RawEvent {
  region: RegionId;
}

export const REGIONS: Record<RegionId, string> = {
  central: 'المنطقة الوسطى',
  western: 'المنطقة الغربية',
  eastern: 'المنطقة الشرقية',
  southern: 'المنطقة الجنوبية',
  northern: 'المنطقة الشمالية',
};

export const TYPES: Record<EventType, string> = {
  career_fair: 'ملتقى توظيف',
  conference: 'مؤتمر',
  exhibition: 'معرض',
  workshop: 'ورشة / ملتقى',
};

export const STATUSES: Record<EventStatus, string> = {
  confirmed: 'مؤكد',
  tentative: 'مبدئي',
  postponed: 'مؤجل',
  cancelled: 'ملغي',
};

// المدينة -> المنطقة. المنطقة تُشتق من المدينة لتبقى مصدراً واحداً للحقيقة.
// مصدر واحد مشترك مع الجامع الآلي (scripts/collector)
export const CITY_REGION = cities as Record<string, RegionId>;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function validate(list: RawEvent[]): void {
  const ids = new Set<string>();
  for (const e of list) {
    const where = `الفعالية ${e.id}`;
    if (ids.has(e.id)) throw new Error(`${where}: معرّف مكرر`);
    ids.add(e.id);
    if (!DATE_RE.test(e.start) || !DATE_RE.test(e.end)) throw new Error(`${where}: صيغة التاريخ يجب أن تكون YYYY-MM-DD`);
    if (e.end < e.start) throw new Error(`${where}: تاريخ النهاية قبل البداية`);
    if (!(e.city in CITY_REGION)) throw new Error(`${where}: المدينة "${e.city}" غير معرّفة في CITY_REGION`);
    if (!(e.type in TYPES)) throw new Error(`${where}: نوع غير معروف "${e.type}"`);
    if (!(e.status in STATUSES)) throw new Error(`${where}: حالة غير معروفة "${e.status}"`);
    // أي فعالية حقيقية يجب أن تحمل رابط المصدر الرسمي. التجريبية فقط تُعفى.
    if (!e.demo && !e.source_url) throw new Error(`${where}: لا يوجد source_url (مطلوب لكل فعالية غير تجريبية)`);
  }
}

validate(raw as RawEvent[]);

export const events: HREvent[] = (raw as RawEvent[])
  .map((e) => ({ ...e, region: CITY_REGION[e.city] }))
  .sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));

export const hasDemo = events.some((e) => e.demo);

// ---------- تنسيق التواريخ (ميلادي، أرقام لاتينية) ----------
const LOCALE = 'ar-SA-u-ca-gregory-nu-latn';

function parts(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d, date: new Date(Date.UTC(y, m - 1, d)) };
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', ...opts });

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function monthLabel(key: string): string {
  return fmt({ month: 'long', year: 'numeric' }).format(parts(`${key}-01`).date);
}

export function monthShort(iso: string): string {
  return fmt({ month: 'short' }).format(parts(iso).date);
}

export function dayNum(iso: string): string {
  return String(parts(iso).d);
}

export function formatRange(start: string, end: string): string {
  const f = fmt({ day: 'numeric', month: 'long', year: 'numeric' });
  if (start === end) return f.format(parts(start).date);
  const a = parts(start);
  const b = parts(end);
  if (a.y === b.y && a.m === b.m) {
    return `${a.d} – ${b.d} ${fmt({ month: 'long', year: 'numeric' }).format(b.date)}`;
  }
  return `${f.format(a.date)} – ${f.format(b.date)}`;
}

export function formatDay(iso: string): string {
  return fmt({ day: 'numeric', month: 'long', year: 'numeric' }).format(parts(iso).date);
}

export function groupByMonth(list: HREvent[]): { key: string; label: string; items: HREvent[] }[] {
  const map = new Map<string, HREvent[]>();
  for (const e of list) {
    const k = monthKey(e.start);
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(e);
  }
  return [...map.entries()].map(([key, items]) => ({ key, label: monthLabel(key), items }));
}
