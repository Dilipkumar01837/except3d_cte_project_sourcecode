/** Cosmetic environment previews. World IDs, access and progression stay server-owned. */
export const worldArtPreviews = [
  { slug: 'python-forest', title: 'Python Forest', image: '/world-python.webp' },
  { slug: 'javascript-jungle', title: 'JavaScript Jungle', image: '/world-javascript.webp' },
  { slug: 'typescript-tundra', title: 'TypeScript Tundra', image: '/world-typescript.webp' },
  { slug: 'rust-realm', title: 'Rust Realm', image: '/world-rust.webp' },
  { slug: 'go-galaxy', title: 'Go Galaxy', image: '/world-go.webp' },
] as const;

export function worldArtwork(slug: string, existing?: string | null): string | undefined {
  return worldArtPreviews.find((world) => world.slug === slug)?.image || existing || undefined;
}
