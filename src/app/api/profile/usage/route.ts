import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    const projects = await db.project.findMany({
      where: { user_id: session.user.id },
      select: { id: true },
    });

    if (projects.length === 0) {
      return NextResponse.json({ totalCandidates: 0 });
    }

    const projectIds = projects.map((p) => p.id);
    const totalCandidates = await db.candidate.count({
      where: { project_id: { in: projectIds } },
    });

    return NextResponse.json({ totalCandidates });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
