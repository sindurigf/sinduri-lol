import { expect, test } from './test';
import { gotoSettled } from './settle';
import { ENGINE_INVARIANT } from './tags';

test.describe('/credits Made with AI', () => {
  test(
    'lists every AI-made drawing with a link to where it is',
    ENGINE_INVARIANT,
    async ({ page }) => {
      await gotoSettled(page, '/credits/');
      const section = page.locator('#ai');
      await expect(
        section.getByRole('heading', { level: 2, name: 'Made with AI' }),
      ).toBeVisible();
      await expect(
        section.getByRole('link', {
          name: 'The hopping bunny on the homepage',
        }),
      ).toHaveAttribute('href', '/');
      await expect(
        section.getByRole('link', {
          name: 'The sun, the meadow, the burrow and everything in them on the homepage',
        }),
      ).toHaveAttribute('href', '/');
      await expect(
        section.getByRole('link', {
          name: 'The laughing bunny in the logo and app icons, the running bunny in the tab icon, and the leaping bunny in the footer and on page tops',
        }),
      ).toHaveAttribute('href', '/brand/');
      await expect(
        section.getByRole('link', {
          name: 'The About cats and their control and trick icons',
        }),
      ).toHaveAttribute('href', '/about/');
      await expect(
        section.getByText('The climbing bunny in Let It Fall', { exact: true }),
      ).toBeVisible();
      await expect(
        section.getByText(
          'The moving bunny, the signpost, the ship, the ring, the red stone and the mountains in the animations on other pages',
          { exact: true },
        ),
      ).toBeVisible();
      await expect(
        section.getByRole('link', {
          name: 'The laughing bunny on the /about/ tile',
        }),
      ).toHaveAttribute('href', '/about/');
    },
  );

  test('links the AI disclosure', ENGINE_INVARIANT, async ({ page }) => {
    await gotoSettled(page, '/credits/');
    await expect(
      page.locator('#ai').getByRole('link', { name: 'AI disclosure' }),
    ).toHaveAttribute('href', /\/AI_DISCLOSURE\.md$/);
  });
});
