import { NextResponse } from 'next/server';

export async function GET() {
  const results: Record<string, string> = {};

  // Check env vars
  results.supabase_url = process.env.NEXT_PUBLIC_SUPABASE_URL ? 'SET' : 'MISSING';
  results.supabase_anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? 'SET' : 'MISSING';
  results.supabase_service = process.env.SUPABASE_SERVICE_ROLE_KEY ? 'SET' : 'MISSING';
  results.anthropic_key = process.env.ANTHROPIC_API_KEY ? 'SET' : 'MISSING';

  // Check module imports
  try {
    await import('mammoth');
    results.mammoth = 'OK';
  } catch (e: any) {
    results.mammoth = 'FAIL: ' + e.message;
  }

  try {
    // @ts-expect-error
    await import('pdf-parse');
    results.pdf_parse = 'OK';
  } catch (e: any) {
    results.pdf_parse = 'FAIL: ' + e.message;
  }

  try {
    const { createAdminClient } = await import('@/lib/supabase/admin');
    createAdminClient();
    results.supabase_admin = 'OK';
  } catch (e: any) {
    results.supabase_admin = 'FAIL: ' + e.message;
  }

  try {
    const { getClaudeClient } = await import('@/lib/claude/client');
    getClaudeClient();
    results.claude_client = 'OK';
  } catch (e: any) {
    results.claude_client = 'FAIL: ' + e.message;
  }

  return NextResponse.json(results);
}
