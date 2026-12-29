import { NextRequest, NextResponse } from 'next/server';
import { getRelatedStats } from '@/lib/edge-related-stats';

const STATS_CONFIG = {
  programs: {
    folderPath:
      process.env.SITECORE_PROGRAMS_PATH ||
      '/sitecore/content/CHU/chu/Data/Program',
    refFieldName: 'Faculty',
    sumFieldName: undefined,
  },
  credits: {
    folderPath:
      process.env.SITECORE_COURSES_PATH ||
      '/sitecore/content/CHU/chu/Data/Course',
    refFieldName: 'OfferedBy',
    sumFieldName: 'CreditHours',
  },
} as const;

type StatType = keyof typeof STATS_CONFIG;

export async function GET(req: NextRequest) {
  const type = req.nextUrl.searchParams.get('type') as StatType | null;
  const targetId = req.nextUrl.searchParams.get('targetId');
  const language = req.nextUrl.searchParams.get('language') || 'en';

  if (!type || !(type in STATS_CONFIG)) {
    return NextResponse.json(
      { error: 'Invalid or missing "type" param. Use "programs" or "credits".' },
      { status: 400 }
    );
  }

  if (!targetId) {
    return NextResponse.json({ total: 0, sum: 0 });
  }

  const config = STATS_CONFIG[type];

  try {
    const result = await getRelatedStats({
      folderPath: config.folderPath,
      language,
      refFieldName: config.refFieldName,
      targetId,
      sumFieldName: config.sumFieldName,
    });

    console.log(`[related-stats:${type}]`, {
      folderPath: config.folderPath,
      language,
      targetId,
      ...result,
    });

    return NextResponse.json({ total: result.total, sum: result.sum });
  } catch (err) {
    console.error(`[related-stats:${type}] error:`, err);
    return NextResponse.json(
      { total: 0, sum: 0, error: (err as Error).message },
      { status: 502 }
    );
  }
}