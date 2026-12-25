import { test, expect } from '@playwright/test';

async function waitForBoot(page) { await expect(page.locator('#boot-loader')).toHaveCount(0, { timeout: 6000 }); }

test('the new game loads and starts a combat run', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await waitForBoot(page);
  await expect(page.locator('#loading-screen')).toHaveClass(/hidden/);
  await expect(page.locator('#game-title')).toContainText('PAPER');
  await page.getByRole('button', { name: /LET’S MAKE A SCENE/i }).click();
  await expect(page.locator('#game-hud')).not.toHaveClass(/hidden/);
  const word = (await page.locator('#word').innerText()).trim();
  expect(word.length).toBeGreaterThan(1);
  await page.keyboard.type(word);
  await page.waitForTimeout(150);
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause-dialog')).toBeVisible();
  await page.getByRole('button', { name: /BACK TO THE ACTION/i }).click();
  await page.getByRole('button', { name: /How to play/i }).click();
  await expect(page.locator('#help-dialog')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the dojo exposes an original tutorial and mobile typing field', async ({ page }) => {
  await page.goto('/');
  await waitForBoot(page);
  await page.getByRole('button', { name: /Enter the dojo/i }).click();
  await expect(page.locator('#training-note')).not.toHaveClass(/hidden/);
  await expect(page.locator('#lesson-title')).toHaveText(/Your words hit hard/i);
  await expect(page.locator('#touch-type')).toHaveAttribute('placeholder', /Space = dodge/i);
});

test('theme and multiplayer setup controls are available', async ({ page }) => {
  await page.goto('/');
  await waitForBoot(page);
  await page.getByRole('button', { name: /Switch to light theme/i }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: /2-player local/i }).click();
  await expect(page.locator('#contest-dialog')).toBeVisible();
  await page.getByRole('button', { name: /Close local match setup/i }).click();
  await page.getByRole('button', { name: /Online room/i }).click();
  await expect(page.locator('#online-dialog')).toBeVisible();
  await page.getByRole('button', { name: /Close online room/i }).click();
  await page.getByRole('button', { name: /Personal bests/i }).click();
  await expect(page.locator('#records-dialog')).toBeVisible();
  await expect(page.locator('[data-record-period="week"]')).toBeVisible();
  await page.getByRole('button', { name: /This week/i }).click();
  await expect(page.locator('#period-label')).toContainText('WEEK');
});

test('boot loader shows the logo, morphs into a stepped pixel-liquid bar, then clears', async ({ page }) => {
  await page.route('**/assets/logo.png', async route => {
    await new Promise(resolve => setTimeout(resolve, 800));
    await route.continue();
  });
  await page.goto('/');
  await expect(page.locator('#boot-loader')).toBeVisible();
  await expect(page.locator('#boot-loader')).toHaveClass(/morph/, { timeout: 1500 });
  const easing = await page.locator('#boot-loader .boot-fill').evaluate(el => getComputedStyle(el).animationTimingFunction);
  expect(easing).toContain('steps(');
  await expect(page.locator('#boot-loader')).toHaveCount(0, { timeout: 6000 });
});

test('big logo has cubic-bezier hover and clicking either logo does not reload the page', async ({ page }) => {
  await page.goto('/');
  await waitForBoot(page);
  const easing = await page.locator('#logo-button img').evaluate(el => getComputedStyle(el).transitionTimingFunction);
  expect(easing).toContain('cubic-bezier');
  await page.evaluate(() => { window.logoClickSentinel = 'alive'; });
  const before = page.url();
  await page.locator('#logo-button').click();
  await expect(page.locator('#logo-button')).toHaveClass(/pop/);
  await page.locator('.brand').click();
  expect(page.url()).toBe(before);
  expect(await page.evaluate(() => window.logoClickSentinel)).toBe('alive');
});

test('desktop stage picker is visible, clickable and updates the chosen world', async ({ page }) => {
  await page.goto('/');
  await waitForBoot(page);
  for (const stage of ['0', '1', '2']) {
    const button = page.locator(`[data-stage="${stage}"]`);
    await expect(button).toBeVisible();
    const inside = await button.evaluate(el => {
      const b = el.getBoundingClientRect();
      const v = document.querySelector('#viewport').getBoundingClientRect();
      return b.bottom <= v.bottom + 1 && b.top >= v.top - 1;
    });
    expect(inside).toBe(true);
  }
  await page.locator('[data-stage="1"]').click();
  await expect(page.locator('[data-stage="1"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-stage="0"]')).toHaveAttribute('aria-pressed', 'false');
});

test('buttons have resting ledge depth, press travel and click ripple', async ({ page }) => {
  await page.goto('/');
  await waitForBoot(page);
  const ledges = await page.evaluate(() => ['.play-button', '.training-button', '#time-button', '#local-button', '.stage-option'].map(selector => {
    const style = getComputedStyle(document.querySelector(selector));
    return { selector, shadow: style.boxShadow, overflow: style.overflow };
  }));
  for (const button of ledges) {
    expect(button.shadow).not.toBe('none');
    expect(button.overflow).toBe('hidden');
  }
  const box = await page.locator('#help-button').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  const pressedShadow = await page.locator('#help-button').evaluate(el => getComputedStyle(el).boxShadow);
  expect(pressedShadow).not.toContain('0 4px');
  expect(await page.locator('#help-button .pf-ripple').count()).toBeGreaterThan(0);
  await page.mouse.up();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /Switch to light theme/i }).click();
  const lightEdge = await page.locator('#time-button').evaluate(el => getComputedStyle(el).boxShadow);
  expect(lightEdge).not.toBe('none');
});

test.describe('mobile phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('all menu modes are legible and reachable', async ({ page }) => {
    await page.goto('/');
  await waitForBoot(page);
    for (const name of [/LET’S MAKE A SCENE/i, /Enter the dojo/i, /90-second rush/i, /Personal bests/i, /2-player local/i, /Online room/i, /Hillside/i, /Deskspace/i, /Afterhours/i]) {
      const button = page.getByRole('button', { name });
      await expect(button).toBeVisible();
      const box = await button.boundingBox();
      const fontSize = await button.evaluate(el => parseFloat(getComputedStyle(el).fontSize));
      expect(box.height).toBeGreaterThanOrEqual(24);
      expect(fontSize).toBeGreaterThanOrEqual(10);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  });

  test('touch move buttons and native typing field drive combat', async ({ page }) => {
    await page.goto('/');
  await waitForBoot(page);
    await page.getByRole('button', { name: /LET’S MAKE A SCENE/i }).click();
    await expect(page.locator('#touch-controls')).not.toHaveClass(/hidden/);
    await page.locator('[data-touch-move="launch"]').click();
    await expect(page.locator('[data-touch-move="launch"]')).toHaveClass(/selected/);
    const word = (await page.locator('#word').innerText()).trim();
    await page.locator('#touch-type').focus();
    await page.locator('#touch-type').fill(word[0]);
    await expect(page.locator('#word > span.typed')).toHaveCount(1);
    await expect(page.locator('#word > span.current')).toHaveCount(1);
  });

  test('menu and touch buttons have tactile depth and thumb-sized targets', async ({ page }) => {
    await page.goto('/');
  await waitForBoot(page);
    const buttons = ['.training-button', '#time-button', '#records-button', '#local-button', '#online-button', '.stage-option'];
    for (const selector of buttons) {
      const info = await page.locator(selector).first().evaluate(el => ({ height: el.getBoundingClientRect().height, shadow: getComputedStyle(el).boxShadow }));
      expect(info.height).toBeGreaterThanOrEqual(32);
      expect(info.shadow).not.toBe('none');
    }
    await page.getByRole('button', { name: /LET’S MAKE A SCENE/i }).click();
    await page.locator('[data-touch-move="heavy"]').tap();
    expect(await page.locator('[data-touch-move="heavy"] .pf-ripple').count()).toBeGreaterThan(0);
    const touchHeight = await page.locator('[data-touch-move="heavy"]').evaluate(el => el.getBoundingClientRect().height);
    expect(touchHeight).toBeGreaterThanOrEqual(40);
  });

  test('phone space bar dodges without triggering on suggested words', async ({ page }) => {
    await page.goto('/');
  await waitForBoot(page);
    await page.getByRole('button', { name: /LET’S MAKE A SCENE/i }).click();
    const stamina = () => page.locator('#stamina-fill').evaluate(el => parseFloat(el.style.width));
    await page.locator('#touch-type').evaluate(el => {
      el.value = 'hi ';
      el.dispatchEvent(new InputEvent('input', { bubbles: true, data: 'hi ', inputType: 'insertText' }));
    });
    expect(await stamina()).toBe(100);
    await page.locator('#touch-type').evaluate(el => {
      el.value = ' ';
      el.dispatchEvent(new InputEvent('input', { bubbles: true, data: ' ', inputType: 'insertText' }));
    });
    await expect.poll(stamina, { timeout: 1000 }).toBeLessThan(95);
    await expect(page.locator('#touch-dodge')).toHaveClass(/fired/);
  });

  test('long-press text selection and context menu are suppressed', async ({ page }) => {
    await page.goto('/');
  await waitForBoot(page);
    await page.getByRole('button', { name: /LET’S MAKE A SCENE/i }).click();
    const selectable = await page.evaluate(() => ({
      button: getComputedStyle(document.querySelector('.touch-movement button')).userSelect,
      word: getComputedStyle(document.querySelector('#word')).userSelect,
      input: getComputedStyle(document.querySelector('#touch-type')).userSelect,
    }));
    expect(selectable.button).toBe('none');
    expect(selectable.word).toBe('none');
    expect(selectable.input).toBe('text');
    const prevented = await page.evaluate(() => {
      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      document.querySelector('.touch-movement button').dispatchEvent(event);
      return event.defaultPrevented;
    });
    expect(prevented).toBe(true);
  });

  test('declares installable PWA metadata', async ({ page }) => {
    await page.goto('/');
  await waitForBoot(page);
    const pwa = await page.evaluate(() => ({
      manifest: document.querySelector('link[rel="manifest"]')?.getAttribute('href'),
      appleIcon: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href'),
      appleCapable: document.querySelector('meta[name="apple-mobile-web-app-capable"]')?.getAttribute('content'),
      viewport: document.querySelector('meta[name="viewport"]')?.getAttribute('content'),
    }));
    expect(pwa.manifest).toMatch(/^manifest\.webmanifest/);
    expect(pwa.appleIcon).toBe('assets/icon-180.png');
    expect(pwa.appleCapable).toBe('yes');
    expect(pwa.viewport).toContain('viewport-fit=cover');
    const manifest = await (await page.request.get('/manifest.webmanifest')).json();
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3);
    expect(manifest.icons.some(icon => icon.src.includes('icon.svg'))).toBe(false);
    expect(manifest.icons.some(icon => icon.src.includes('icon-512.png'))).toBe(true);
  });
});
