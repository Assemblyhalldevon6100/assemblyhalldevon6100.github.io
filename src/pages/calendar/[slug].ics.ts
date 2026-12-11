import type { APIRoute, GetStaticPaths } from 'astro';
import { events, REGIONS, type RegionId } from '../../lib/events';
import { buildCalendar, calendarName, ICS_HEADERS } from '../../lib/ics';

// /calendar/all.ics و /calendar/central.ics ... (رابط اشتراك يتحدّث تلقائياً)
export const getStaticPaths = (() =>
  [{ params: { slug: 'all' } }, ...Object.keys(REGIONS).map((r) => ({ params: { slug: r } }))]) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params, site }) => {
  const slug = params.slug as string;
  const region = slug === 'all' ? undefined : (slug as RegionId);
  // الاشتراك للقادمة فقط (+ ما انتهى خلال آخر 30 يوماً)، وإلا امتلأ تقويم المشترك بدورات قديمة
  const cutoff = new Date(Date.now() - 30 * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Riyadh' });
  const recent = events.filter((e) => e.end >= cutoff && !e.suggested); // اقتراحات الزوار غير المعتمدة لا تدخل التقويم
  const list = region ? recent.filter((e) => e.region === region) : recent;
  return new Response(buildCalendar(list, calendarName(region), site), { headers: ICS_HEADERS });
};
