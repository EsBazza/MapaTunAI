import type { Metadata } from 'next';
import { AreaPage, areaMetadata } from '../../../area-page';

type Props = { params: Promise<{ region: string; province: string; city: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { region, province, city } = await params;
  return areaMetadata([region, province, city]);
}

/** The report card for one city or town. */
export default async function Page({ params }: Props) {
  const { region, province, city } = await params;
  return <AreaPage segments={[region, province, city]} />;
}
