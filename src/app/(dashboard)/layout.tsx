import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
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
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  return (
    <ChatWrapper>
      <div className="flex h-screen overflow-hidden bg-[#f8f9fb]">
        <Sidebar />
        <div className="flex flex-1 flex-col overflow-hidden">
          <Header
            email={user.email}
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
