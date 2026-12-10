export const SITE_ORIGIN = 'https://codetoescape.in';
export const publicPages = [
  {
    path: '/',
    heading: 'Code to Escape',
    description:
      'Explore Python Forest, solve programming challenges and unlock escape rooms. Earn XP and challenge other players in coding duels.',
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
