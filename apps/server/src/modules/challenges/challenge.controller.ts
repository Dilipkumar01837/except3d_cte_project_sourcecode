import { getGradableLanguages } from '../challenges/languages.js';
import type { Request, Response } from 'express';
import { ProgrammingLanguage } from '@prisma/client';
import { env } from '../../config/index.js';
import { prisma } from '../../shared/lib/prisma.js';
import { sendError, sendSuccess } from '../../shared/lib/response.js';
import { enqueueSubmission } from './execution.queue.js';
import { executeWithRunner } from './judge-execution.js';
import { reserveHintSlot, HintQuotaExceededError } from './hint-quota.js';
import {
  AiHintUnavailableError,
  generateAiErrorHint,
  generateAdaptiveHint,
  type AdaptiveHintType,
} from './ai-hint.service.js';
import { resolveChallengeRoom } from '../worlds/challenge-room.service.js';
import { recordLearningActivity } from '../learning/learning-profile.service.js';

function playerId(req: Request, res: Response): string | undefined {
  const id = req.user?.sub;
  if (!id) sendError(res, 401, 'UNAUTHORIZED', 'Not authenticated');
  return id;
}

function stringParam(req: Request, res: Response, key: string): string | undefined {
  const value = req.params[key];
  if (typeof value !== 'string' || value.length === 0)
    sendError(res, 400, 'VALIDATION_ERROR', `Missing ${key}`);
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

/** Shared validation for submit/run payloads. Responds on failure and returns undefined. */
function submissionBody(
  req: Request,
  res: Response,
): { language: ProgrammingLanguage; sourceCode: string } | undefined {
  const body = req.body as { language?: string; sourceCode?: string };
  if (
    typeof body.sourceCode !== 'string' ||
    body.sourceCode.length === 0 ||
    body.sourceCode.length > 100_000
  ) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Source code must be between 1 and 100000 characters');
    return;
  }
  if (!Object.values(ProgrammingLanguage).includes(body.language as ProgrammingLanguage)) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Unsupported language');
    return;
  }
  return { language: body.language as ProgrammingLanguage, sourceCode: body.sourceCode };
}

/** Lists only published challenge metadata; test data never leaves this boundary. */
export async function listChallenges(_req: Request, res: Response): Promise<void> {
  const challenges = await prisma.challenge.findMany({
    where: { isPublished: true },
    orderBy: [{ difficulty: 'asc' }, { createdAt: 'desc' }],
    select: {
      id: true,
      slug: true,
      title: true,
      difficulty: true,
      type: true,
      tags: true,
      supportedLanguages: true,
      xpReward: true,
      timeLimitMs: true,
      memoryLimitMb: true,
    },
  });
  sendSuccess(res, { challenges });
}

/** Returns a published challenge and its visible examples only. */
export async function getChallenge(req: Request, res: Response): Promise<void> {
  const slug = stringParam(req, res, 'slug');
  if (!slug) return;
  const challenge = await prisma.challenge.findFirst({
    where: { slug, isPublished: true },
    include: {
      testCases: {
        where: { isHidden: false },
        orderBy: { sortOrder: 'asc' },
        select: { id: true, input: true, expectedOutput: true, explanation: true },
      },
      hints: { orderBy: { level: 'asc' }, select: { level: true, xpPenalty: true } },
    },
  });
  if (!challenge) {
    sendError(res, 404, 'NOT_FOUND', 'Challenge not found');
    return;
  }
  // Signed-in players also receive the escape-room context so the challenge
  // screen can frame the room and route back to the map. Anonymous callers get
  // the plain challenge, keeping the endpoint public.
  const userId = req.user?.sub;
  const gameLevelContext = userId ? await resolveChallengeRoom(userId, challenge.id) : null;
  sendSuccess(res, { challenge: { ...challenge, gameLevelContext } });
}

export async function getHint(req: Request, res: Response): Promise<void> {
  const id = playerId(req, res);
  const slug = stringParam(req, res, 'slug');
  const level = Number.parseInt(String(req.params['level']), 10);
  if (!id || !slug || !Number.isInteger(level) || level < 1) {
    if (Number.isNaN(level)) sendError(res, 400, 'VALIDATION_ERROR', 'Invalid hint level');
    return;
  }
  const hint = await prisma.challengeHint.findFirst({
    where: { level, challenge: { slug, isPublished: true } },
    select: { id: true, content: true, xpPenalty: true },
  });
  if (!hint) {
    sendError(res, 404, 'NOT_FOUND', 'Hint not found');
    return;
  }
  // Record the reveal exactly once per player per hint so a hint is charged
  // a single time even if the player double-clicks or re-requests the level.
  const existing = await prisma.playerHintReveal.findUnique({
    where: { userId_hintId: { userId: id, hintId: hint.id } },
    select: { id: true, resolvedAfter: true, helpful: true },
  });
  const alreadyRevealed = existing !== null;
  if (!alreadyRevealed) {
    await prisma.playerHintReveal.create({ data: { userId: id, hintId: hint.id } });
  }
  sendSuccess(res, {
    hint: {
      content: hint.content,
      xpPenalty: hint.xpPenalty,
      alreadyRevealed,
      resolvedAfter: existing?.resolvedAfter ?? false,
      helpful: existing?.helpful ?? null,
    },
  });
}

export async function getAiHint(req: Request, res: Response): Promise<void> {
  const id = playerId(req, res);
  const slug = stringParam(req, res, 'slug');
  const body = req.body as { language?: string; sourceCode?: string; hintType?: AdaptiveHintType };
  if (!id || !slug) return;
  if (
    typeof body.sourceCode !== 'string' ||
    body.sourceCode.length === 0 ||
    body.sourceCode.length > 100_000
  ) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Source code must be between 1 and 100000 characters');
    return;
  }
  if (typeof body.language !== 'string') {
    sendError(res, 400, 'VALIDATION_ERROR', 'Language is required');
    return;
  }
  const challenge = await prisma.challenge.findFirst({
    where: { slug, isPublished: true },
    select: {
      id: true,
      title: true,
      statement: true,
      difficulty: true,
      testCases: {
        where: { isHidden: false },
        select: { input: true, expectedOutput: true },
        orderBy: { sortOrder: 'asc' },
        take: 8,
      },
    },
  });
  if (!challenge) {
    sendError(res, 404, 'NOT_FOUND', 'Challenge not found');
    return;
  }
  // Consume the quota slot before the provider call; a check-then-insert race
  // would let parallel requests overshoot the allowance.
  let reservationId: string;
  let quota: Awaited<ReturnType<typeof reserveHintSlot>>['quota'];
  try {
    const reservation = await reserveHintSlot(
      id,
      { windowMs: env.aiHintWindowMs, limit: env.aiHintDailyLimit },
      { challengeId: challenge.id, language: body.language as ProgrammingLanguage },
    );
    reservationId = reservation.reservationId;
    quota = reservation.quota;
  } catch (error) {
    if (error instanceof HintQuotaExceededError) {
      sendError(
        res,
        429,
        'HINT_QUOTA_EXCEEDED',
        `You have used all ${String(env.aiHintDailyLimit)} AI hints for now. Try again after ${new Date(Date.now() + env.aiHintWindowMs).toISOString()}.`,
      );
      return;
    }
    throw error;
  }
  try {
    const profile = await prisma.userLearningProfile.findUnique({
      where: { userId: id },
      select: { personalizedHintsOptOut: true },
    });
    const adaptive = await generateAdaptiveHint({
      userId: id,
      challenge,
      language: body.language,
      sourceCode: body.sourceCode,
      personalized: profile?.personalizedHintsOptOut !== true,
      requestedType: body.hintType,
    });
    await prisma.aiHintHistory.update({
      where: { id: reservationId },
      data: { hint: adaptive.hint },
    });
    await prisma.hintHistory.create({
      data: {
        userId: id,
        challengeId: challenge.id,
        language: body.language as ProgrammingLanguage,
        hintType: adaptive.hintType,
        hintText: adaptive.hint,
        contextSnapshot: JSON.parse(JSON.stringify(adaptive.contextSnapshot)) as object,
        attemptsBefore: adaptive.attemptsBefore,
      },
    });
    sendSuccess(res, {
      hint: adaptive.hint,
      hintType: adaptive.hintType,
      personalized: adaptive.personalized,
      hintId: reservationId,
      resolvedAfter: false,
      helpful: null,
      guardrailTriggered: adaptive.guardrailTriggered,
      quota,
    });
  } catch (error) {
    // Release the reserved slot so a failed generation does not burn quota.
    await prisma.aiHintHistory.delete({ where: { id: reservationId } }).catch(() => undefined);
    sendError(
      res,
      503,
      'AI_HINT_UNAVAILABLE',
      error instanceof AiHintUnavailableError
        ? error.message
        : 'AI hints are temporarily unavailable.',
    );
  }
}

export async function getAiErrorHint(req: Request, res: Response): Promise<void> {
  const id = playerId(req, res);
  const slug = stringParam(req, res, 'slug');
  const body = req.body as {
    language?: string;
    sourceCode?: string;
    errorType?: string;
    errorMessage?: string;
    line?: number;
    column?: number;
  };
  if (!id || !slug) return;
  if (
    typeof body.sourceCode !== 'string' ||
    body.sourceCode.length === 0 ||
    body.sourceCode.length > 100_000 ||
    typeof body.language !== 'string' ||
    !Object.values(ProgrammingLanguage).includes(body.language as ProgrammingLanguage) ||
    typeof body.errorType !== 'string' ||
    typeof body.errorMessage !== 'string' ||
    body.errorMessage.length === 0 ||
    (body.line !== undefined && (!Number.isInteger(body.line) || body.line < 1)) ||
    (body.column !== undefined && (!Number.isInteger(body.column) || body.column < 1))
  ) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Invalid AI error hint request');
    return;
  }
  const challenge = await prisma.challenge.findFirst({
    where: { slug, isPublished: true },
    select: { id: true, statement: true },
  });
  if (!challenge) {
    sendError(res, 404, 'NOT_FOUND', 'Challenge not found');
    return;
  }
  let reservationId: string;
  let quota: Awaited<ReturnType<typeof reserveHintSlot>>['quota'];
  try {
    const reservation = await reserveHintSlot(
      id,
      { windowMs: env.aiHintWindowMs, limit: env.aiHintDailyLimit },
      { challengeId: challenge.id, language: body.language as ProgrammingLanguage },
    );
    reservationId = reservation.reservationId;
    quota = reservation.quota;
  } catch (error) {
    if (error instanceof HintQuotaExceededError) {
      sendError(
        res,
        429,
        'HINT_QUOTA_EXCEEDED',
        `You have used all ${String(env.aiHintDailyLimit)} AI hints for now. Try again after ${new Date(Date.now() + env.aiHintWindowMs).toISOString()}.`,
      );
      return;
    }
    throw error;
  }
  try {
    const hint = await generateAiErrorHint({
      statement: challenge.statement,
      language: body.language,
      sourceCode: body.sourceCode,
      errorType: body.errorType,
      errorMessage: body.errorMessage,
      line: body.line,
      column: body.column,
    });
    await prisma.aiHintHistory.update({
      where: { id: reservationId },
      data: {
        hint: `${hint.explanation}\n\nHint: ${hint.hint}${hint.suggestedFix ? `\n\nSuggested direction: ${hint.suggestedFix}` : ''}`,
      },
    });
    sendSuccess(res, {
      hint,
      hintId: reservationId,
      resolvedAfter: false,
      helpful: null,
      quota,
    });
  } catch (error) {
    // Release the reserved slot: a blocked or failed generation must not burn quota.
    await prisma.aiHintHistory.delete({ where: { id: reservationId } }).catch(() => undefined);
    sendError(
      res,
      503,
      'AI_HINT_UNAVAILABLE',
      error instanceof AiHintUnavailableError
        ? error.message
        : 'AI hints are temporarily unavailable.',
    );
  }
}

/** Records a player's self-report that an AI hint was or was not helpful. */
export async function submitAiHintFeedback(req: Request, res: Response): Promise<void> {
  const id = playerId(req, res);
  const hintId = stringParam(req, res, 'hintId');
  const body = req.body as { helpful?: unknown };
  if (!id || !hintId) return;
  if (typeof body.helpful !== 'boolean') {
    sendError(res, 400, 'VALIDATION_ERROR', 'helpful must be a boolean');
    return;
  }
  const result = await prisma.aiHintHistory.updateMany({
    where: { id: hintId, userId: id },
    data: { helpful: body.helpful },
  });
  if (result.count === 0) {
    sendError(res, 404, 'NOT_FOUND', 'Hint not found');
    return;
  }
  sendSuccess(res, { hintId, helpful: body.helpful });
}

/** Records a player's self-report that a revealed static hint was or was not helpful. */
export async function submitHintFeedback(req: Request, res: Response): Promise<void> {
  const id = playerId(req, res);
  const slug = stringParam(req, res, 'slug');
  const levelParam = stringParam(req, res, 'level');
  const body = req.body as { helpful?: unknown };
  if (!id || !slug || !levelParam) return;
  const level = Number.parseInt(levelParam, 10);
  if (!Number.isInteger(level) || level < 1) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Invalid hint level');
    return;
  }
  if (typeof body.helpful !== 'boolean') {
    sendError(res, 400, 'VALIDATION_ERROR', 'helpful must be a boolean');
    return;
  }
  const hint = await prisma.challengeHint.findFirst({
    where: { level, challenge: { slug, isPublished: true } },
    select: { id: true },
  });
  if (!hint) {
    sendError(res, 404, 'NOT_FOUND', 'Hint not found');
    return;
  }
  const result = await prisma.playerHintReveal.updateMany({
    where: { userId: id, hintId: hint.id },
    data: { helpful: body.helpful },
  });
  if (result.count === 0) {
    sendError(res, 404, 'NOT_FOUND', 'Hint has not been revealed');
    return;
  }
  sendSuccess(res, { level, helpful: body.helpful });
}

/** Persists an immutable submission and atomically schedules it for the isolated worker. */
export async function createSubmission(req: Request, res: Response): Promise<void> {
  const userId = playerId(req, res);
  const slug = stringParam(req, res, 'slug');
  const body = submissionBody(req, res);
  if (!userId || !slug || !body) return;
  const challenge = await prisma.challenge.findFirst({ where: { slug, isPublished: true } });
  if (!challenge || !challenge.supportedLanguages.includes(body.language)) {
    sendError(res, 404, 'NOT_FOUND', 'Challenge or language not available');
    return;
  }
  const { available, unavailable } = await getGradableLanguages();
  const offline = unavailable.find((item) => item.language === body.language);
  if (offline) {
    res.status(422).json({
      success: false,
      error: { code: 'LANGUAGE_UNAVAILABLE', message: offline.reason, available },
    });
    return;
  }
  // Escape-room gate. A challenge bound to a published level is behind a door;
  // enforcing it here means a direct API call cannot skip the room map. Unbound
  // challenges (Explore, duels) resolve to null and stay freely playable.
  const room = await resolveChallengeRoom(userId, challenge.id);
  if (room && room.access !== 'OPEN') {
    const key = room.lock?.requiresKeyTitle;
    sendError(
      res,
      403,
      'ROOM_LOCKED',
      room.access === 'LOCKED'
        ? key
          ? `This room is locked. You need the ${key}.`
          : 'This room is locked.'
        : 'Clear the previous room before entering this one.',
    );
    return;
  }
  const submission = await prisma.submission.create({
    data: {
      userId,
      challengeId: challenge.id,
      language: body.language,
      sourceCode: body.sourceCode,
    },
  });
  try {
    await enqueueSubmission(submission.id);
  } catch {
    await prisma.submission.update({
      where: { id: submission.id },
      data: {
        status: 'INTERNAL_ERROR',
        compilerOutput: 'The execution queue is currently unavailable.',
        completedAt: new Date(),
      },
    });
  }
  void recordLearningActivity(userId, {
    challengeId: challenge.id,
    language: body.language,
  });
  sendSuccess(res, { submission }, 202);
}

/**
 * Runs the current code against the challenge's visible example cases without
 * persisting anything. Hidden cases never leave the server boundary here.
 */
export async function runCode(req: Request, res: Response): Promise<void> {
  const userId = playerId(req, res);
  const slug = stringParam(req, res, 'slug');
  const body = submissionBody(req, res);
  if (!userId || !slug || !body) return;
  const challenge = await prisma.challenge.findFirst({
    where: { slug, isPublished: true },
    include: {
      testCases: {
        where: { isHidden: false },
        orderBy: { sortOrder: 'asc' },
        select: { id: true, input: true, expectedOutput: true },
      },
    },
  });
  if (!challenge || !challenge.supportedLanguages.includes(body.language)) {
    sendError(res, 404, 'NOT_FOUND', 'Challenge or language not available');
    return;
  }
  const { available, unavailable } = await getGradableLanguages();
  const offline = unavailable.find((item) => item.language === body.language);
  if (offline) {
    res.status(422).json({
      success: false,
      error: { code: 'LANGUAGE_UNAVAILABLE', message: offline.reason, available },
    });
    return;
  }
  let result;
  try {
    result = await executeWithRunner({
      language: body.language,
      sourceCode: body.sourceCode,
      timeLimitMs: challenge.timeLimitMs,
      memoryLimitMb: challenge.memoryLimitMb,
      testCases: challenge.testCases,
    });
  } catch (error) {
    console.error('Code runner failed during execution', error);
    sendError(
      res,
      502,
      'RUNNER_UNAVAILABLE',
      'Grading stopped unexpectedly. Please try again shortly.',
    );
    return;
  }
  void recordLearningActivity(userId, {
    challengeId: challenge.id,
    language: body.language,
    timeTakenMs: result.executionTimeMs,
    solved: result.status === 'ACCEPTED',
  });
  sendSuccess(res, { run: result });
}

export async function listSubmissions(req: Request, res: Response): Promise<void> {
  const userId = playerId(req, res);
  const slug = stringParam(req, res, 'slug');
  if (!userId || !slug) return;
  const submissions = await prisma.submission.findMany({
    where: { userId, challenge: { slug } },
    orderBy: { createdAt: 'desc' },
    take: 30,
    select: {
      id: true,
      language: true,
      status: true,
      score: true,
      executionTimeMs: true,
      memoryUsedKb: true,
      createdAt: true,
      completedAt: true,
    },
  });
  sendSuccess(res, { submissions });
}

/** Returns detailed results only to the submission owner; hidden case inputs are never exposed. */
export async function getSubmission(req: Request, res: Response): Promise<void> {
  const userId = playerId(req, res);
  const submissionId = stringParam(req, res, 'submissionId');
  if (!userId || !submissionId) return;
  const submission = await prisma.submission.findFirst({
    where: { id: submissionId, userId },
    include: { results: true },
  });
  if (!submission) {
    sendError(res, 404, 'NOT_FOUND', 'Submission not found');
    return;
  }
  const visibleCaseIds = new Set(
    (
      await prisma.challengeTestCase.findMany({
        where: { challengeId: submission.challengeId, isHidden: false },
        select: { id: true },
      })
    ).map((testCase) => testCase.id),
  );
  const results = submission.results.map((result) =>
    visibleCaseIds.has(result.testCaseId)
      ? { ...result, testCase: { isHidden: false } }
      : {
          passed: result.passed,
          executionTimeMs: result.executionTimeMs,
          memoryUsedKb: result.memoryUsedKb,
          testCase: { isHidden: true },
        },
  );
  // Compiler/runtime logs are program-controlled output and can contain a hidden
  // test's stdin (e.g. a program that echoes its input to stderr before failing).
  // They are therefore withheld whenever any hidden case failed, so the hidden
  // set cannot be recovered from a failing run.
  const failedHiddenCase = submission.results.some(
    (result) => !visibleCaseIds.has(result.testCaseId) && !result.passed,
  );
  const { compilerOutput, runtimeOutput, ...safeSubmission } = submission;
  sendSuccess(res, {
    submission: {
      ...safeSubmission,
      ...(failedHiddenCase ? {} : { compilerOutput, runtimeOutput }),
      results,
    },
  });
}

/** Lightweight polling endpoint. It deliberately omits code, logs and test-level detail. */
export async function getSubmissionStatus(req: Request, res: Response): Promise<void> {
  const userId = playerId(req, res);
  const submissionId = stringParam(req, res, 'submissionId');
  if (!userId || !submissionId) return;
  const submission = await prisma.submission.findFirst({
    where: { id: submissionId, userId },
    select: {
      id: true,
      status: true,
      score: true,
      executionTimeMs: true,
      memoryUsedKb: true,
      createdAt: true,
      completedAt: true,
    },
  });
  if (!submission) {
    sendError(res, 404, 'NOT_FOUND', 'Submission not found');
    return;
  }
  sendSuccess(res, { submission });
}
