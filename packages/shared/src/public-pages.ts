const heroDescription =
  'Solve coding challenges in 3D escape rooms with a 2D fallback. Get AI hints, earn XP, climb the leaderboards and race in live duels.';
export const SITE_ORIGIN = 'https://codetoescape.in';
export const trustPages = [
  {
    path: '/about',
    heading: 'About',
    description:
      'Code to Escape is a programming game. Solve a coding challenge to open the next room, or compete in a live duel.',
    detail: 'Start with the Python Forest puzzle on the home page before creating an account.',
  },
  {
    path: '/contact',
    heading: 'Contact',
    description:
      'Report bugs or suggest improvements on GitHub. Issues are public. Never include passwords, private data or security details.',
    detail: 'https://github.com/Dilipkumar01837/except3d_cte_project_sourcecode/issues',
  },
  {
    path: '/privacy',
    heading: 'Privacy',
    description:
      'Draft placeholder for legal review. Gameplay telemetry is opt-in. Account details and progress are stored to run the game.',
    detail:
      'AI hints send challenge text, language, your code and sometimes error details to Groq without account identifiers. Personal information in code or errors may still be shared. When hosted grading is enabled, JDoodle may receive non-Python code and test inputs. Keep private data out of submissions.',
  },
  {
    path: '/terms',
    heading: 'Terms',
    description:
      'Draft placeholder for legal review. Use your own account, play fairly and respect other players.',
    detail: 'Do not submit harmful code or interfere with other players or services.',
  },
] as const;
export const publicPages = [
  ...trustPages,
  {
    path: '/',
    heading: 'Code to Escape',
    description: heroDescription,
  },
  {
    path: '/explore',
    heading: 'Explore missions',
    description: 'Browse programming missions by difficulty and choose a challenge to play.',
  },
  {
    path: '/login',
    heading: 'Sign in',
    description: 'Sign in to continue your challenges and return to your escape rooms.',
  },
  {
    path: '/register',
    heading: 'Create an account',
    description: 'Create a player profile to save your solutions, earn XP and play coding duels.',
  },
  {
    path: '/forgot-password',
    heading: 'Recover your account',
    description: 'Request a password reset link to get back to your player account.',
  },
  {
    path: '/reset-password',
    heading: 'Reset your password',
    description: 'Use your recovery link to choose a new password.',
  },
  {
    path: '/design-system',
    heading: 'Design system',
    description: 'Preview the components used in Code to Escape.',
  },
] as const;
export function publicPage(path: string) {
  return publicPages.find((page) => page.path === (path.replace(/\/$/, '') || '/'));
}
export function pageTitle(page: (typeof publicPages)[number]) {
  return page.path === '/' ? page.heading : page.heading + ' — Code to Escape';
}

export function renderPublicPage(template: string, page: (typeof publicPages)[number]) {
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
        '</p>' +
        (page.path === '/login' || page.path === '/register'
          ? '<p>' + heroDescription + '</p>'
          : '') +
        ('detail' in page
          ? page.path === '/contact'
            ? '<p><a href="' + page.detail + '">GitHub issues</a></p>'
            : '<p>' + page.detail + '</p>'
          : '') +
        '<a href="/">Code to Escape</a></main>',
    );
  }
  return html;
}
