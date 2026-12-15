import { areaImage } from '../../../area-image';

export const alt = 'Area summary: projects, contract amounts, warning signs and cancelled contracts';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
// Totals change only with an import; re-render at most hourly.
export const revalidate = 3600;

export default async function Image({ params }: { params: Promise<{ region: string; province: string; city: string }> }) {
  const { region, province, city } = await params;
  return areaImage([region, province, city]);
}
