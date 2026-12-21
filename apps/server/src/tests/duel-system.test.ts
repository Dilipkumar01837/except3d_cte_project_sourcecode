import { connectRedis, redis } from '../shared/lib/redis.js';
import * as socket from '../shared/lib/socket.js';
import { resetProbe } from '../modules/challenges/languages.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { ProgrammingLanguage } from '@prisma/client';
import { createApp } from '../app/create-app.js';
import { prisma } from '../shared/lib/prisma.js';
import { createDuelSubmission, expireStaleDuels } from '../modules/duels/duel.service.js';

interface ApiBody<T = Record<string, unknown>> {
  success: boolean;
  data: T;
  error?: { code: string; message: string };
}

function body<T>(res: { body: unknown }): ApiBody<T> {
  return res.body as ApiBody<T>;
}

interface TokenUser {
  accessToken: string;
  user: { id: string };
}

const app = createApp();
const password = 'Test123456!';
const stamp = Date.now();
const emails = [
  `duel_a_${String(stamp)}@example.com`,
  `duel_b_${String(stamp)}@example.com`,
  `duel_c_${String(stamp)}@example.com`,
];
const usernames = [
  `duel_a_${String(stamp).slice(-8)}`,
  `duel_b_${String(stamp).slice(-8)}`,
  `duel_c_${String(stamp).slice(-8)}`,
];
const auth = (token: string) => `Bearer ${token}`;

async function register(index: number): Promise<TokenUser> {
  const res = await request(app).post('/api/v1/auth/register').send({
    collegeName: 'Test College',
    stream: 'CSE',
    email: emails[index],
    username: usernames[index],
    password,
  });
  expect(res.status).toBe(201);
  return body<TokenUser>(res).data;
}

describe('Duel lobby and submissions', () => {
  let first: TokenUser;
  let second: TokenUser;
  let third: TokenUser;
  let challengeId = '';
  let duelId = '';
  let lobbyId = '';

  beforeAll(async () => {
    [first, second, third] = await Promise.all([register(0), register(1), register(2)]);
    const challenge = await prisma.challenge.create({
      data: {
        slug: `duel-test-${String(stamp)}`,
        title: 'Duel test challenge',
        statement: 'Print a value.',
        difficulty: 'EASY',
        type: 'ALGORITHMS',
        supportedLanguages: [ProgrammingLanguage.PYTHON],
        isPublished: true,
      },
    });
    challengeId = challenge.id;
  });

  afterAll(async () => {
    if (duelId) await prisma.duelMatch.delete({ where: { id: duelId } }).catch(() => undefined);
    if (lobbyId) await prisma.duelMatch.delete({ where: { id: lobbyId } }).catch(() => undefined);
    if (challengeId)
      await prisma.challenge.delete({ where: { id: challengeId } }).catch(() => undefined);
    await prisma.user.deleteMany({ where: { email: { in: emails } } }).catch(() => undefined);
  });

  it('distinguishes missing and unpublished challenges', async () => {
    const create = (id: string) =>
      request(app)
        .post('/api/v1/duels')
        .set('Authorization', auth(first.accessToken))
        .send({ challengeId: id });
    await create('missing').expect(404);
    await prisma.challenge.update({ where: { id: challengeId }, data: { isPublished: false } });
    try {
      const response = await create(challengeId).expect(404);
      expect(response.body).toMatchObject({ error: { code: 'NOT_FOUND' } });
    } finally {
      await prisma.challenge.update({ where: { id: challengeId }, data: { isPublished: true } });
    }
  });
  it('removes and notifies both queued players when the cached grader goes offline without charging', async () => {
    await connectRedis();
    const notify = vi.spyOn(socket, 'emitToUser').mockImplementation(() => undefined);
    const coins = () =>
      prisma.profile.findMany({
        where: { userId: { in: [first.user.id, second.user.id] } },
        orderBy: { userId: 'asc' },
        select: { coins: true },
      });
    const before = await coins();
    const queue = (token: string) =>
      request(app)
        .post('/api/v1/social/matchmaking')
        .set('Authorization', auth(token))
        .send({ challengeId });
    resetProbe();
    vi.stubEnv('PYTHON_WASM_GRADER', 'false');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({ ok: true }).mockRejectedValue(new Error('private runner')),
    );
    try {
      await queue(first.accessToken).expect(202);
      await queue(second.accessToken).expect(422);
      expect(await coins()).toEqual(before);
      expect(await prisma.duelMatch.count({ where: { challengeId } })).toBe(0);
      for (const id of [first.user.id, second.user.id]) {
        expect(notify).toHaveBeenCalledWith(id, 'social:match-unavailable', {
          challengeId,
          message: 'Grading for this challenge is temporarily unavailable.',
        });
        expect(
          await redis.zscore('cte:social:matchmaking:ranked', id + ':' + challengeId),
        ).toBeNull();
      }
    } finally {
      notify.mockRestore();
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
      resetProbe();
      await redis.zrem(
        'cte:social:matchmaking:ranked',
        first.user.id + ':' + challengeId,
        second.user.id + ':' + challengeId,
      );
    }
  });

  it('blocks direct and ranked creation when grading is offline', async () => {
    resetProbe();
    vi.stubEnv('PYTHON_WASM_GRADER', 'false');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    try {
      await request(app)
        .post('/api/v1/duels')
        .set('Authorization', auth(first.accessToken))
        .send({ challengeId })
        .expect(422)
        .expect((res) => {
          expect(res.body).toMatchObject({
            error: { code: 'LANGUAGE_UNAVAILABLE', available: [] },
          });
        });
      await request(app)
        .post('/api/v1/social/matchmaking')
        .set('Authorization', auth(first.accessToken))
        .send({ challengeId })
        .expect(422);
      expect(await prisma.duelMatch.count({ where: { challengeId } })).toBe(0);
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
      resetProbe();
    }
  });

  it('creates and lists an open duel', async () => {
    const created = await request(app)
      .post('/api/v1/duels')
      .set('Authorization', auth(first.accessToken))
      .send({ challengeId });
    expect(created.status).toBe(201);
    duelId = body<{ duel: { id: string; status: string } }>(created).data.duel.id;
    expect(body<{ duel: { status: string } }>(created).data.duel.status).toBe('OPEN');

    const listed = await request(app)
      .get('/api/v1/duels')
      .set('Authorization', auth(second.accessToken));
    expect(listed.status).toBe(200);
    expect(
      body<{ duels: Array<{ id: string }> }>(listed).data.duels.some((duel) => duel.id === duelId),
    ).toBe(true);
  });

  it('reports an offline open duel without consuming it, and rejects self-joins', async () => {
    const join = (token: string) =>
      request(app)
        .post('/api/v1/duels/' + duelId + '/join')
        .set('Authorization', auth(token));
    await join(first.accessToken).expect(409);
    resetProbe();
    vi.stubEnv('PYTHON_WASM_GRADER', 'false');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('private runner')));
    try {
      const res = await join(second.accessToken).expect(422);
      expect(res.body).toMatchObject({ error: { code: 'LANGUAGE_UNAVAILABLE', available: [] } });
      expect(res.text).not.toContain('private runner');
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
      resetProbe();
    }
  });

  it('joins the duel and blocks non-participants', async () => {
    const joined = await request(app)
      .post(`/api/v1/duels/${duelId}/join`)
      .set('Authorization', auth(second.accessToken));
    expect(joined.status).toBe(200);
    expect(
      body<{ duel: { status: string; opponent: { id: string } } }>(joined).data.duel,
    ).toMatchObject({
      status: 'ACTIVE',
      opponent: { id: second.user.id },
    });

    const hidden = await request(app)
      .get(`/api/v1/duels/${duelId}`)
      .set('Authorization', auth(third.accessToken));
    expect(hidden.status).toBe(404);
  });

  it('accepts a submission from a duel participant', async () => {
    const submitted = await request(app)
      .post(`/api/v1/duels/${duelId}/submissions`)
      .set('Authorization', auth(first.accessToken))
      .send({ language: 'PYTHON', sourceCode: 'print(1)' });
    expect(submitted.status).toBe(202);
    expect(body<{ submission: { duelId: string } }>(submitted).data.submission.duelId).toBe(duelId);
  });

  it('blocks a user from holding two active duels at once', async () => {
    // first and second are both ACTIVE in duelId from the join above, so the
    // one-duel-at-a-time guard must refuse a second duel for either of them.
    const blockedCreate = await request(app)
      .post('/api/v1/duels')
      .set('Authorization', auth(first.accessToken))
      .send({ challengeId });
    expect(blockedCreate.status).toBe(409);
    expect(body(blockedCreate).error?.code).toBe('DUEL_UNAVAILABLE');

    // third is uninvolved and can still open a lobby.
    const lobby = await request(app)
      .post('/api/v1/duels')
      .set('Authorization', auth(third.accessToken))
      .send({ challengeId });
    expect(lobby.status).toBe(201);
    lobbyId = body<{ duel: { id: string } }>(lobby).data.duel.id;

    const blockedJoin = await request(app)
      .post(`/api/v1/duels/${lobbyId}/join`)
      .set('Authorization', auth(second.accessToken));
    expect(blockedJoin.status).toBe(409);
  });
});

describe('Duel expiry', () => {
  const expiryEmails = [
    `duel_exp_a_${String(stamp)}@example.com`,
    `duel_exp_b_${String(stamp)}@example.com`,
  ];
  let creator: TokenUser;
  let opponent: TokenUser;
  let challengeId = '';
  const created: string[] = [];

  beforeAll(async () => {
    const [a, b] = await Promise.all([
      request(app)
        .post('/api/v1/auth/register')
        .send({
          collegeName: 'Test College',
          stream: 'CSE',
          email: expiryEmails[0],
          username: `duel_exp_a_${String(stamp).slice(-8)}`,
          password,
        }),
      request(app)
        .post('/api/v1/auth/register')
        .send({
          collegeName: 'Test College',
          stream: 'CSE',
          email: expiryEmails[1],
          username: `duel_exp_b_${String(stamp).slice(-8)}`,
          password,
        }),
    ]);
    creator = body<TokenUser>(a).data;
    opponent = body<TokenUser>(b).data;
    const challenge = await prisma.challenge.create({
      data: {
        slug: `duel-expiry-${String(stamp)}`,
        title: 'Duel expiry challenge',
        statement: 'Print a value.',
        difficulty: 'EASY',
        type: 'ALGORITHMS',
        supportedLanguages: [ProgrammingLanguage.PYTHON],
        isPublished: true,
      },
    });
    challengeId = challenge.id;
  });

  afterAll(async () => {
    await prisma.duelMatch.deleteMany({ where: { id: { in: created } } }).catch(() => undefined);
    if (challengeId)
      await prisma.challenge.delete({ where: { id: challengeId } }).catch(() => undefined);
    await prisma.user.deleteMany({ where: { email: { in: expiryEmails } } }).catch(() => undefined);
  });

  it('cancels a stale open lobby and a stale active duel, leaving fresh ones alone', async () => {
    const longAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    const runningLongAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);

    const staleOpen = await prisma.duelMatch.create({
      data: { creatorId: creator.user.id, challengeId, status: 'OPEN', createdAt: longAgo },
    });
    const staleActive = await prisma.duelMatch.create({
      data: {
        creatorId: creator.user.id,
        opponentId: opponent.user.id,
        challengeId,
        status: 'ACTIVE',
        startedAt: runningLongAgo,
        createdAt: runningLongAgo,
      },
    });
    const freshOpen = await prisma.duelMatch.create({
      data: { creatorId: creator.user.id, challengeId, status: 'OPEN' },
    });
    created.push(staleOpen.id, staleActive.id, freshOpen.id);

    const cancelled = await expireStaleDuels();
    expect(cancelled).toBeGreaterThanOrEqual(2);

    const afterStaleOpen = await prisma.duelMatch.findUnique({ where: { id: staleOpen.id } });
    const afterStaleActive = await prisma.duelMatch.findUnique({ where: { id: staleActive.id } });
    const afterFresh = await prisma.duelMatch.findUnique({ where: { id: freshOpen.id } });
    expect(afterStaleOpen?.status).toBe('CANCELLED');
    expect(afterStaleOpen?.completedAt).not.toBeNull();
    expect(afterStaleActive?.status).toBe('CANCELLED');
    expect(afterFresh?.status).toBe('OPEN');
  });

  it('refuses a submission to an expired active duel', async () => {
    const expired = await prisma.duelMatch.create({
      data: {
        creatorId: creator.user.id,
        opponentId: opponent.user.id,
        challengeId,
        status: 'ACTIVE',
        startedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
        createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
      },
    });
    created.push(expired.id);

    const submission = await createDuelSubmission(
      creator.user.id,
      expired.id,
      ProgrammingLanguage.PYTHON,
      'print(1)',
    );
    expect(submission).toBeNull();
  });
});
