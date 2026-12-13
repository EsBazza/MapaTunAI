import { verifyAdminPage } from '@/lib/admin/session';
import ModerationConsole from './ModerationConsole';

export default async function AdminReportsPage() {
  const session = await verifyAdminPage();
  return <ModerationConsole email={session.email} role={session.role} />;
}
