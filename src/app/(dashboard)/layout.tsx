import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { Sidebar } from '@/components/layout/sidebar';
import { Header } from '@/components/layout/header';
import { ChatWrapper } from '@/components/chat/chat-wrapper';

export const metadata: Metadata = {
  title: '工作台',
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect('/login');
  }

  const profile = await db.user.findUnique({
    where: { id: session.user.id },
    select: { full_name: true },
  });

  return (
    <ChatWrapper>
      <div className="flex h-screen overflow-hidden bg-[#f8f9fb]">
        <Sidebar />
        <div className="flex flex-1 flex-col overflow-hidden">
          <Header
            email={session.user.email ?? undefined}
            fullName={profile?.full_name ?? undefined}
          />
          <main className="flex-1 overflow-y-auto p-5 md:p-8">
            {children}
          </main>
        </div>
      </div>
    </ChatWrapper>
  );
}
