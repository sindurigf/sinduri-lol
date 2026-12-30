import { expect, test, type Page } from './test';

/** The shows that start by themselves (docs/STYLEGUIDE.md "Shows"): accessibility only. */
const SENT = '/contact/sent/';
const FOOTER = {
  name: 'the footer name',
  route: '/career/',
  target: '.footer-name',
  canvas: '.word-laughs',
};
const SHOWS = [
  FOOTER,
  {
    name: 'the signpost on the 404 page',
    route: '/no-such-signpost',
    target: '.signpost',
    canvas: '.signpost',
  },
  {
    name: 'the ship on the message sent page',
    route: SENT,
    target: '.set-sail',
    canvas: '.set-sail',
  },
  {
    name: 'the beacons at the end of a post',
    route: '/blog/five-years-in-drupal/',
    target: '.beacons',
    canvas: '.beacons-scene',
  },
] as const;
type Show = (typeof SHOWS)[number];

/* ms: SC 2.2.2 asks for a pause control on anything longer. */
const LONGEST_MS = 5_000;
/* ms between two looks at a canvas: several frames apart. */
const LOOK_MS = 250;

const open = async (
  page: Page,
  { route, target }: Show,
  reducedMotion: 'reduce' | 'no-preference',
) => {
  await page.emulateMedia({ reducedMotion });
  await page.goto(route);
  await page
    .locator(target)
    .evaluate((el) => el.scrollIntoView({ block: 'center' }));
};

/** The canvas's pixels, or an empty string while nothing is drawn. */
const picture = (page: Page, { canvas }: Show): Promise<string> =>
  page.evaluate((selector) => {
    const el = document.querySelector<HTMLCanvasElement>(selector);
    if (!el?.width || !el.height) return '';
    const pixels = el
      .getContext('2d')!
      .getImageData(0, 0, el.width, el.height).data;
    return pixels.some(Boolean) ? el.toDataURL() : '';
  }, canvas);

const isMoving = async (page: Page, show: Show): Promise<boolean> => {
  const before = await picture(page, show);
  await page.waitForTimeout(LOOK_MS);
  return before !== '' && before !== (await picture(page, show));
};

/** Media query events run just before a frame, so the second frame is after them. */
const reducedMotionHeard = async (page: Page) => {
  await page.waitForFunction(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  await page.evaluate(
    () =>
      new Promise((heard) =>
        requestAnimationFrame(() => requestAnimationFrame(heard)),
      ),
  );
};

const expectStarted = (page: Page, show: Show) =>
  expect
    .poll(() => isMoving(page, show), { message: `${show.name} never plays` })
    .toBe(true);

const expectStill = async (page: Page, show: Show, message: string) => {
  expect(await isMoving(page, show), message).toBe(false);
  expect(await picture(page, show), `${show.name} is empty`).not.toBe('');
};

test.describe('shows that start by themselves', () => {
  test.use({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' });

  for (const show of SHOWS) {
    test(`${show.name}: hidden from assistive technology, no pointer, and still within 5 seconds`, async ({
      page,
    }) => {
      await open(page, show, 'no-preference');
      await expectStarted(page, show);
      await expect(page.locator(show.canvas)).toHaveAttribute(
        'aria-hidden',
        'true',
      );
      await expect(page.locator(show.canvas)).toHaveCSS(
        'pointer-events',
        'none',
      );
      await page.waitForTimeout(LONGEST_MS);
      await expectStill(page, show, `${show.name} moves for over 5 seconds`);
    });

    test(`${show.name}: Escape ends it`, async ({ page }) => {
      await open(page, show, 'no-preference');
      await expectStarted(page, show);
      await page.keyboard.press('Escape');
      await expectStill(page, show, `${show.name} moves after Escape`);
    });

    test(`${show.name}: no sideways scroll on a phone`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 800 });
      await open(page, show, 'no-preference');
      await expectStarted(page, show);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        `${show.name} widens the page (SC 1.4.10)`,
      ).toBeLessThanOrEqual(320);
    });
  }

  for (const show of SHOWS.filter((each) => each !== FOOTER)) {
    test(`${show.name}: one still picture under reduced motion`, async ({
      page,
    }) => {
      await open(page, show, 'reduce');
      await expect
        .poll(() => picture(page, show), { message: `${show.name} is empty` })
        .not.toBe('');
      await expectStill(page, show, `${show.name} moves under reduced motion`);
    });

    test(`${show.name}: reduced motion switched on mid-run stops it`, async ({
      page,
    }) => {
      await open(page, show, 'no-preference');
      await expectStarted(page, show);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await reducedMotionHeard(page);
      await expectStill(page, show, `${show.name} still moves`);
    });
  }

  test('under reduced motion the footer rabbit stands where it always does', async ({
    page,
  }) => {
    await open(page, FOOTER, 'reduce');
    await page.waitForLoadState('networkidle');
    await expect(page.locator(FOOTER.canvas)).toHaveCount(0);
    await expect(page.locator('.footer-rabbit')).toBeVisible();
  });

  for (const [how, act] of [
    [
      'reduced motion switched on',
      (page: Page) => page.emulateMedia({ reducedMotion: 'reduce' }),
    ],
    [
      'Let It Fall',
      (page: Page) => page.locator('[data-let-it-fall]').press('Enter'),
    ],
  ] as const)
    test(`${how} mid-run gives the footer its own rabbit and name back`, async ({
      page,
    }) => {
      await open(page, FOOTER, 'no-preference');
      await expectStarted(page, FOOTER);
      await act(page);
      await expect(page.locator(FOOTER.canvas)).toHaveCount(0);
      await expect(page.locator('.footer-name')).not.toHaveAttribute(
        'data-laughing',
      );
    });

  test('a stubbed successful send reaches the message sent page', async ({
    page,
  }) => {
    /* WebKit cannot fulfill a redirect status, so the stub answers with the sent page itself. */
    await page.route('**/contact/send/', async (route) =>
      route.fulfill({ response: await page.request.get(SENT) }),
    );
    await page.goto('/contact/');
    await page.getByLabel('Name').fill('Test');
    await page.getByLabel('Email').fill('test@example.com');
    await page.getByLabel('Message').fill('A test message.');
    await page.getByRole('button', { name: 'Send Message' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Message Sent' }),
    ).toBeVisible();
  });
});
