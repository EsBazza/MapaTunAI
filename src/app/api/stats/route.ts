import { getNationalStats } from '@/lib/stats';

export async function GET() {
  try {
    const stats = await getNationalStats();
    return Response.json(stats, {
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600' },
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    return Response.json({ error: 'Failed to fetch stats' }, { status: 500 });
  }
}
