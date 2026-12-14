const READING_IMAGE_ROOT = '/images/recently-asked/reading';

export const RECENTLY_ASKED_READING_HERO = `${READING_IMAGE_ROOT}/Hooty%20reads%20the%20news.png`;
export const RECENTLY_ASKED_READING_BOOK = `${READING_IMAGE_ROOT}/Soft%203D%20open%20book%20with%20ribbon.png`;
export const RECENTLY_ASKED_READING_FALLBACK = '/images/Reading%20Practice/Book%2Cpng-clean.png';

const LEGACY_TITLE_COVERS = [
  { title: 'James Hargreaves and the Spinning Jenny', file: '01-Spinning-Jenny.png' },
  { title: 'Modern Management', file: '02-Modern-Management.png' },
  { title: 'Verbal and Nonverbal Messages', file: '03-Verbal-and-Nonverbal-Messages.png' },
  { title: 'The Reintroduction of the Beaver to Britain', file: '04-Beaver-in-Britain.png' },
  { title: 'Seaweed', file: '05-Seaweed.png' },
  { title: 'The Thames Tunnel', file: '06-Thames-Tunnel.png' },
  { title: 'The Placebo Effect', file: '07-Placebo-Effect.png' },
  { title: 'Travel Books', file: '08-Travel-Books.png' },
  { title: 'Dolphin Sound', file: '09-Dolphin-Sound.png' },
  { title: 'The Development of Plastic', file: '10-Development-of-Plastic.png' },
  { title: 'Yawning', file: '11-Yawning.png' },
  { title: 'Star Performers', file: '12-Star-Performers.png' },
];

const normalizeTitle = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export const getRecentlyAskedReadingCover = (title: string) => {
  const normalizedTitle = normalizeTitle(title);
  const match = LEGACY_TITLE_COVERS.find((cover) => {
    const normalizedCoverTitle = normalizeTitle(cover.title);
    return normalizedTitle.includes(normalizedCoverTitle) || normalizedCoverTitle.includes(normalizedTitle);
  });
  return (match ? `${READING_IMAGE_ROOT}/${encodeURIComponent(match.file)}` : RECENTLY_ASKED_READING_FALLBACK);
};
