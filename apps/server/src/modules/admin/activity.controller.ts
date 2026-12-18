import type { Request, Response } from 'express';
import { prisma } from '../../shared/lib/prisma.js';
import { sendError, sendSuccess } from '../../shared/lib/response.js';

export function csvCell(value: unknown): string {
  let text = value == null ? '' : typeof value === 'string' ? value : JSON.stringify(value);
  if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

export async function activityReport(req: Request, res: Response): Promise<void> {
  const from = new Date(
    typeof req.query['from'] === 'string'
      ? req.query['from']
      : new Date(Date.now() - 30 * 86400000).toISOString(),
  );
  const to = new Date(
    typeof req.query['to'] === 'string' ? req.query['to'] : new Date().toISOString(),
  );
  const page = Number(req.query['page'] ?? 1);
  if (
    !Number.isFinite(from.getTime()) ||
    !Number.isFinite(to.getTime()) ||
    from > to ||
    !Number.isSafeInteger(page) ||
    page > 2_000_000 ||
    page < 1
  ) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Invalid date range or page');
    return;
  }
  const userId = typeof req.query['userId'] === 'string' ? req.query['userId'] : undefined;
  if (req.query['kind'] === 'accounts') {
    const accountWhere = userId ? { id: userId } : {};
    const [total, users] = await Promise.all([
      prisma.user.count({ where: accountWhere }),
      prisma.user.findMany({
        where: accountWhere,
        orderBy: { id: 'asc' },
        skip: (page - 1) * 1000,
        take: 1000,
        select: {
          id: true,
          username: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
          profile: {
            select: {
              displayName: true,
              collegeName: true,
              stream: true,
              mobileNumber: true,
              level: true,
              xp: true,
              codingStreak: true,
              completedChallenges: true,
            },
          },
        },
      }),
    ]);
    const rows = [
      [
        'user_id',
        'username',
        'email',
        'display_name',
        'college',
        'stream',
        'mobile',
        'role',
        'active',
        'joined_utc',
        'level',
        'xp',
        'streak',
        'completed_challenges',
      ],
      ...users.map((u) => [
        u.id,
        u.username,
        u.email,
        u.profile?.displayName,
        u.profile?.collegeName,
        u.profile?.stream,
        u.profile?.mobileNumber,
        u.role,
        u.isActive,
        u.createdAt.toISOString(),
        u.profile?.level,
        u.profile?.xp,
        u.profile?.codingStreak,
        u.profile?.completedChallenges,
      ]),
    ];
    res.setHeader('X-Total-Count', String(total));
    res.setHeader('Content-Disposition', 'attachment; filename="player-accounts.csv"');
    res
      .type('text/csv')
      .send('\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n'));
    return;
  }
  const where = { userId, createdAt: { gte: from, lte: to } };
  const exporting = req.query['format'] === 'csv';
  const pageSize = exporting ? 1000 : 100;
  const [total, events] = await Promise.all([
    prisma.telemetryEvent.count({ where }),
    prisma.telemetryEvent.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        createdAt: true,
        name: true,
        sessionId: true,
        payload: true,
        user: {
          select: {
            id: true,
            username: true,
            email: true,
            profile: { select: { collegeName: true, stream: true, mobileNumber: true } },
          },
        },
      },
    }),
  ]);
  if (!exporting) {
    sendSuccess(res, { events, total, page, pageSize });
    return;
  }
  const rows = [
    [
      'user_id',
      'username',
      'email',
      'college',
      'stream',
      'mobile',
      'recorded_at_utc',
      'event',
      'session',
      'details',
    ],
    ...events.map((e) => [
      e.user.id,
      e.user.username,
      e.user.email,
      e.user.profile?.collegeName,
      e.user.profile?.stream,
      e.user.profile?.mobileNumber,
      e.createdAt.toISOString(),
      e.name,
      e.sessionId,
      JSON.stringify(e.payload),
    ]),
  ];
  res.setHeader('Content-Disposition', 'attachment; filename="player-activity.csv"');
  res.setHeader('X-Total-Count', String(total));
  res.type('text/csv').send('\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n'));
}
