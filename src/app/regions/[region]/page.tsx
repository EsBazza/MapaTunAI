import { redirect } from 'next/navigation';

type Props = { params: Promise<{ region: string }> };

/** Old region pages now open the map focused on that region, which has the same list and more. */
export default async function RegionPage({ params }: Props) {
  const { region } = await params;
  redirect(`/map?region=${encodeURIComponent(decodeURIComponent(region))}`);
}
