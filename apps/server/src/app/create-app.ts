import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { readFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { API_BASE_PATH, SITE_ORIGIN, publicPages, pageTitle } from '@code-to-escape/shared';
import { env } from '../config/index.js';
import { healthRouter } from '../modules/health/index.js';
import { authRouter } from '../modules/auth/index.js';
import { playerRouter } from '../modules/player/index.js';
import { challengeRouter } from '../modules/challenges/index.js';
import { adminRouter } from '../modules/admin/index.js';
import { dailyRewardRouter } from '../modules/daily-reward/index.js';
import { duelRouter } from '../modules/duels/index.js';
import { telemetryRouter } from '../modules/telemetry/index.js';
import { errorHandler } from '../shared/middleware/error-handler.js';
import { generalRateLimit } from '../shared/middleware/rate-limit.js';
import { requestLogger } from '../shared/middleware/request-logger.js';
import { sceneAdminRouter, sceneRouter } from '../modules/scenes/scene.routes.js';
import { socialRouter } from '../modules/social/social.routes.js';
import { notificationRouter } from '../modules/notifications/notification.routes.js';
import { learningAdminRouter, learningRouter } from '../modules/learning/learning.routes.js';
import { hintsRouter } from '../modules/hints/hints.routes.js';

function mountFrontend(app: ReturnType<typeof express>, prefix: string, directory: string) {
  const frontend = express.Router();
  const root = resolve(directory);
  const isAdmin = prefix === '/admin';
  const routes = isAdmin
    ? [
        '/login',
        '/unauthorized',
        '/dashboard',
        '/users',
        '/users/:id',
        '/challenges',
        '/challenges/new',
        '/challenges/:id/edit',
        '/worlds',
        '/achievements',
        '/system',
        '/analytics',
        '/scenes',
      ]
    : [
        '/login',
        '/register',
        '/forgot-password',
        '/reset-password',
        '/explore',
        '/design-system',
        '/dashboard',
        '/profile',
        '/settings',
        '/challenges',
        '/challenges/:slug',
        '/worlds',
        '/worlds/:worldId',
        '/worlds/:worldId/rooms/:levelNumber',
        '/leaderboard',
        '/duels',
        '/duels/:duelId',
        '/assessments',
        '/friends',
        '/me',
      ];
  const template = readFileSync(resolve(root, 'index.html'), 'utf8');
  const shell = template
    .replace(/<!--landing-->[\s\S]*?<!--\/landing-->/, '')
    .replace(/<link rel="canonical"[^>]*>|<meta property="og:url"[^>]*>/g, '');
  if (!isAdmin) {
    for (const page of publicPages) {
      const title = pageTitle(page);
      const url = SITE_ORIGIN + page.path;
      let html = template.replace(/<title>.*?<\/title>/, '<title>' + title + '</title>');
      for (const [attribute, value] of [
        ['name="description"', page.description],
        ['property="og:description"', page.description],
        ['name="twitter:description"', page.description],
        ['property="og:title"', title],
        ['name="twitter:title"', title],
        ['property="og:url"', url],
      ] as const) {
        html = html.replace(
          new RegExp(attribute + '\\s+content="[^"]*"'),
          attribute + ' content="' + value + '"',
        );
      }
      html = html.replace(/rel="canonical" href="[^"]*"/, 'rel="canonical" href="' + url + '"');
      if (page.path !== '/') {
        html = html.replace(
          /<!--landing-->[\s\S]*?<!--\/landing-->/,
          '<main><h1>' +
            page.heading +
            '</h1><p>' +
            page.description +
            '</p><a href="/">Code to Escape</a></main>',
        );
      }
      frontend.get(page.path, (_req, res) => {
        if (page.path === '/reset-password' || page.path === '/design-system')
          res.set('X-Robots-Tag', 'noindex');
        res.type('html').send(html);
      });
    }
  }
  frontend.use(express.static(root));
  frontend.get(routes, (_req, res) => {
    res.set('X-Robots-Tag', 'noindex').type('html').send(shell);
  });
  frontend.get('*', (req, res, next) => {
    if (extname(req.path) || !req.accepts('html')) {
      next();
      return;
    }
    res.status(404).set('X-Robots-Tag', 'noindex').type('html').send(shell);
  });
  app.use(prefix, (req, res, next) => {
    if (/^\/(api|socket\.io)(\/|$)/i.test(req.path)) {
      next();
      return;
    }
    frontend(req, res, next);
  });
}

export function createApp(): ReturnType<typeof express> {
  const app = express();

  // Without this, req.ip resolves to the reverse proxy for every client, so all
  // rate-limit buckets collapse into one shared counter and a single client can
  // lock out every user. Only the configured number of hops is trusted, so a
  // client cannot spoof X-Forwarded-For to bypass IP rate limits.
  app.set('trust proxy', env.trustProxyHops);

  app.use(compression());
  const adminDirectory = process.env['ADMIN_STATIC_DIR'];
  const gameDirectory = process.env['GAME_STATIC_DIR'];
  if (adminDirectory) mountFrontend(app, '/admin', adminDirectory);
  if (gameDirectory) mountFrontend(app, '/', gameDirectory);

  // Security headers — helmet sets X-Content-Type-Options, X-Frame-Options, etc.
  // We add an explicit CSP for the API (no browser presentation so restrictive is fine).
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      referrerPolicy: { policy: 'no-referrer' },
    }),
  );
  app.use(
    cors({
      origin: env.corsOrigin,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      exposedHeaders: ['X-Request-ID'],
    }),
  );
  app.use(requestLogger);
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  // Render probes liveness every few seconds, even when there are no players.
  app.use(`${API_BASE_PATH}/health`, healthRouter);
  app.use(generalRateLimit);

  app.use(`${API_BASE_PATH}/auth`, authRouter);
  // More-specific sub-paths must be registered before their parent prefix so
  // Express does not match the parent router first and fall through incorrectly.
  app.use(`${API_BASE_PATH}/player/daily-reward`, dailyRewardRouter);
  app.use(`${API_BASE_PATH}/player`, playerRouter);
  app.use(`${API_BASE_PATH}/challenges`, challengeRouter);
  app.use(`${API_BASE_PATH}/hints`, hintsRouter);
  app.use(`${API_BASE_PATH}/admin`, adminRouter);
  app.use(`${API_BASE_PATH}/duels`, duelRouter);
  app.use(`${API_BASE_PATH}/telemetry`, telemetryRouter);
  app.use(`${API_BASE_PATH}/player`, sceneRouter);
  app.use(`${API_BASE_PATH}/admin`, sceneAdminRouter);
  app.use(`${API_BASE_PATH}/social`, socialRouter);
  app.use(`${API_BASE_PATH}/notifications`, notificationRouter);
  app.use(`${API_BASE_PATH}/learning`, learningRouter);
  app.use(`${API_BASE_PATH}/admin`, learningAdminRouter);

  app.use(errorHandler);

  return app;
}
