import type { APIRoute, GetStaticPaths } from 'astro';
import { events } from '../../lib/events';
import { buildCalendar, ICS_HEADERS } from '../../lib/ics';

// /events/<id>.ics : فعالية واحدة (زر "أضف للتقويم")
export const getStaticPaths = (() => events.filter((e) => !e.suggested).map((e) => ({ params: { id: e.id } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params, site }) => {
  const e = events.find((x) => x.id === params.id)!;
  return new Response(buildCalendar([e], e.name_ar, site), { headers: ICS_HEADERS });
};
