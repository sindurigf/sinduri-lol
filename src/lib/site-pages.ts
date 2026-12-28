import {
  categoryLabel,
  getCategoriesWithPosts,
  getPostsByTag,
  getSortedPosts,
  tagLabel,
} from './blog';
import { BRAND_SECTIONS, BRAND_PATH, brandHref } from './brand-sections';
import {
  ABOUT_PATH,
  ACCESSIBILITY_PATH,
  BLOG_PATH,
  CAREER_PATH,
  CONTACT_PATH,
  CREDITS_PATH,
  CV_PATH,
  PRIVACY_PATH,
  SITE_FEED_PATH,
  SITE_MAP_PATH,
  TALKS_PATH,
  categoryHref,
  postHref,
  tagHref,
} from './paths';
import type { MatchablePage } from './page-match';
import { talkDecks } from './talk-deck';

const deckPages = async (): Promise<MatchablePage[]> =>
  [...(await talkDecks())].map(([deck, slides]) => ({
    title: slides[0]?.slide.data.title ?? deck,
    path: `${TALKS_PATH}${deck}/`,
  }));

export interface SiteMapSection {
  title: string;
  pages: MatchablePage[];
}

/* Every page with a second way in (SC 2.4.5); tests/multiple-ways.spec.ts holds it to the build. */
export const siteMapSections = async (): Promise<SiteMapSection[]> => [
  {
    title: 'Pages',
    pages: [
      { title: 'Home', path: '/' },
      { title: 'About', path: ABOUT_PATH },
      { title: 'Career', path: CAREER_PATH },
      { title: 'Get in Touch', path: CONTACT_PATH },
    ],
  },
  {
    title: 'Blog',
    pages: [
      { title: 'All Posts', path: BLOG_PATH },
      ...(await getCategoriesWithPosts()).map((category) => ({
        title: categoryLabel(category),
        path: categoryHref(category),
      })),
      ...(await getSortedPosts()).map((post) => ({
        title: post.data.title,
        path: postHref(post.id),
      })),
    ],
  },
  {
    title: 'Topics',
    pages: [...(await getPostsByTag()).keys()].map((tag) => ({
      title: `Posts Tagged ${tagLabel(tag)}`,
      path: tagHref(tag),
    })),
  },
  {
    title: 'Talks',
    pages: [{ title: 'All Talks', path: TALKS_PATH }, ...(await deckPages())],
  },
  {
    title: 'About This Site',
    pages: [
      { title: 'Accessibility', path: ACCESSIBILITY_PATH },
      { title: 'Privacy', path: PRIVACY_PATH },
      { title: 'Credits', path: CREDITS_PATH },
      { title: 'Brand', path: BRAND_PATH },
    ],
  },
];

/* The pages a lost visitor may have meant: the 404 page matches the address against these. */
export const sitePages = async (): Promise<MatchablePage[]> => {
  const talks = await deckPages();
  return [
    { title: 'Home', path: '/' },
    { title: 'About', path: ABOUT_PATH },
    { title: 'Career', path: CAREER_PATH },
    { title: 'Blog', path: BLOG_PATH },
    { title: 'Contact', path: CONTACT_PATH },
    { title: 'Brand', path: BRAND_PATH },
    { title: 'Accessibility', path: ACCESSIBILITY_PATH },
    { title: 'Privacy', path: PRIVACY_PATH },
    { title: 'Credits', path: CREDITS_PATH },
    { title: 'Site Map', path: SITE_MAP_PATH },
    { title: 'CV', path: CV_PATH },
    { title: 'Talks', path: TALKS_PATH },
    ...(await getCategoriesWithPosts()).map((category) => ({
      title: categoryLabel(category),
      path: categoryHref(category),
    })),
    ...[...(await getPostsByTag()).keys()].map((tag) => ({
      title: tagLabel(tag),
      path: tagHref(tag),
    })),
    { title: 'RSS Feed', path: SITE_FEED_PATH },
    ...(await getSortedPosts()).map((post) => ({
      title: post.data.title,
      path: postHref(post.id),
    })),
    ...BRAND_SECTIONS.map(({ slug, title }) => ({
      title,
      path: brandHref(slug),
    })),
    ...talks,
  ];
};
