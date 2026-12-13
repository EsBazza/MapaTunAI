import { redirect } from 'next/navigation';
import { getAdminSession } from '@/lib/admin/session';
import LoginForm from './LoginForm';

export default async function AdminLoginPage() {
  if (await getAdminSession()) redirect('/admin/reports');
  return (
    <main id="main-content" className="mx-auto flex max-w-sm flex-col px-4 py-16">
      <h1 className="text-2xl font-bold text-ink">Moderation console</h1>
      <p className="mt-1 text-sm text-ink-muted">For MAPATUNAI moderators only. Accounts are created by an administrator.</p>
      <LoginForm />
    </main>
  );
}
