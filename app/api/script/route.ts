import { readFile } from 'fs/promises';
import path from 'path';
import { NextResponse } from 'next/server';
import { logError } from '@/lib/logger';

export async function GET() {
  try {
    const scriptPath = path.join(process.cwd(), 'aa_tracker.lua');
    const content = await readFile(scriptPath, 'utf8');
    return new NextResponse(content, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=60, s-maxage=60',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    logError('script_serve_failed', { err });
    return NextResponse.json(
      { error: 'Tracker script unavailable' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
