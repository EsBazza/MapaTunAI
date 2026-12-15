import { notFound } from 'next/navigation';
import { isValidProjectId } from '@/lib/api';
import { loadProjectDetail } from '@/lib/project-detail';
import type { ProjectDetailData } from '@/hooks/use-projects';
import ProjectView from './ProjectView';

type Props = { params: Promise<{ id: string }> };

/**
 * Rendered on the server so the record shows on first paint, even on a slow phone.
 * The interactive parts (tabs, satellite, share, reports) are client components inside ProjectView.
 */
export default async function ProjectPage({ params }: Props) {
  const { id: rawId } = await params;
  const id = decodeURIComponent(rawId).trim();
  if (!isValidProjectId(id)) notFound();

  const project = await loadProjectDetail(id);
  if (!project) notFound();

  // Same shape the API returns (dates as strings), so a later refetch swaps in cleanly.
  const initial = JSON.parse(JSON.stringify(project)) as ProjectDetailData;
  return <ProjectView id={id} initialProject={initial} />;
}
