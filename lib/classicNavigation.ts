/** Keep old bookmarks usable without routing into the illustrated avatar screen. */
export function initialClassicMode(hash: string): 'story' | 'match' | 'studio' {
  if (hash === '#match') return 'match';
  if (hash === '#studio') return 'studio';
  return 'story';
}
