import type { Metadata } from 'next';
import { AreaPage, areaMetadata } from '../../area-page';

type Props = { params: Promise<{ region: string; province: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { region, province } = await params;
  return areaMetadata([region, province]);
}

/** The report card for one province. */
export default async function Page({ params }: Props) {
  const { region, province } = await params;
  return <AreaPage segments={[region, province]} />;
}
