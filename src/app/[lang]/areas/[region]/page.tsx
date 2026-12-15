import type { Metadata } from 'next';
import { AreaPage, areaMetadata } from '../area-page';

type Props = { params: Promise<{ region: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { region } = await params;
  return areaMetadata([region]);
}

/** The report card for one region. */
export default async function Page({ params }: Props) {
  const { region } = await params;
  return <AreaPage segments={[region]} />;
}
