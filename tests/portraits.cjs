// Optional online check. Load the real external images once, then test each profile.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { join } = require('node:path');
const data = require('../data/directory.json');
const base = process.argv[2] || pathToFileURL(join(__dirname, '..', 'index.html')).href;

async function check(page) {
  await page.goto(base);
  const portraits = Object.entries(data.portraits);
  const cards = page.locator('#cards .monogram img');
  assert.equal(await cards.count(), portraits.length);
  const unavailable = await cards.evaluateAll(async images => {
    for (const img of images) img.loading = 'eager';
    await Promise.allSettled(images.map(img => img.decode()));
    return images.filter(img => !img.naturalWidth || img.hidden).map(img => img.src);
  });
  assert.deepEqual(unavailable, [], 'Directory portraits failed to load');
  // Check visible directory credits before navigating to the first profile.
  for (const [id, photo] of portraits) {
    if (photo.notice) {
      const credit = page.locator('article:has([data-save="' + id + '"]) .card-credit');
      assert.ok(await credit.isVisible());
      assert.ok((await credit.textContent()).includes(photo.notice));
      assert.equal(await credit.locator('a').getAttribute('href'), photo.source);
    }
    if (photo.full_frame || photo.license.startsWith('CC BY-ND ')) {
      const thumbnail = page.locator('.monogram[data-portrait="' + id + '"] img');
      assert.deepEqual(await thumbnail.evaluate(n => {
        const css = getComputedStyle(n);
        return [css.objectFit, css.transform, getComputedStyle(n.parentElement).borderRadius];
      }), ['contain', 'none', '0px'], id);
    }
    if (photo.license === 'GFDL 1.2') {
      const card = page.locator('article:has([data-save="' + id + '"])');
      assert.ok(await card.locator('.card-credit').isVisible());
      assert.ok((await card.locator('.card-credit').innerText()).includes(photo.credit));
      assert.equal(await card.locator('.card-credit a').getAttribute('href'), photo.license_url);
      assert.equal(await card.locator('.monogram img').evaluate(n => getComputedStyle(n).objectFit), 'contain');
    }
  }
  const figure = page.locator('.profile-portrait');
  for (const [id, photo] of portraits) {
    const chef = data.chefs.find(c => c.id === id);
    const route = '#chef/' + id;
    const flickr = photo.source.startsWith('https://www.flickr.com/');
    const destination = flickr ? photo.source : route;
    assert.equal(await page.locator('.monogram[href="' + destination + '"] img').getAttribute('src'), photo.url);
    await page.goto(base + route);
    await page.waitForSelector('[data-profile-save="' + id + '"]');
    const img = figure.locator('img');
    assert.equal(await img.getAttribute('alt'), chef.name);
    assert.equal(await img.getAttribute('src'), photo.url);
    await img.evaluate(n => n.decode());
    assert.ok(await img.isVisible(), chef.name);
    if (photo.full_frame || photo.license.startsWith('CC BY-ND ')) {
      assert.deepEqual(await img.evaluate(n => [getComputedStyle(n).objectFit,
        getComputedStyle(n).borderRadius]), ['contain','0px'], id);
    }
    const caption = await figure.locator('figcaption').textContent();
    for (const value of [photo.credit, photo.license, photo.changes]) assert.ok(caption.includes(value), id);
    if (photo.notice) assert.ok(caption.includes(photo.notice), id);
    if (flickr) {
      assert.ok(caption.includes(photo.title));
      assert.equal(await figure.locator('a:has(img)').getAttribute('href'), photo.source);
    }
    assert.deepEqual(await figure.locator('figcaption a').evaluateAll(nodes => nodes.map(a => a.getAttribute('href'))),
      [photo.source, photo.license_url], chef.name);
    const extras = data.additional_portraits[id] || [];
    const toggle = figure.getByRole('button',{name:'Next photo'});
    const back = figure.getByRole('button',{name:'Previous photo'});
    assert.equal(await toggle.count(), extras.length ? 1 : 0);
    assert.equal(await back.count(), extras.length ? 1 : 0);
    for (const [index,extra] of extras.entries()) {
      await toggle.click();
      assert.equal(await figure.locator('.photo-nav span').innerText(), 'Photo '+(index+2)+' of '+(extras.length+1));
      await img.evaluate(n => n.decode());
      assert.equal(await img.getAttribute('src'), extra.url);
      const imageLink = figure.locator('a:has(img)');
      if (extra.source.startsWith('https://www.flickr.com/')) {
        assert.equal(await imageLink.getAttribute('href'), extra.source);
      } else {
        assert.equal(await imageLink.count(), 0);
      }
      assert.equal(await img.evaluate(n => getComputedStyle(n).objectFit), 'contain');
      const second = await figure.locator('figcaption').textContent();
      if (extra.notice) assert.ok(second.includes(extra.notice), id);
      for (const value of [extra.credit, extra.title, extra.license, extra.changes]) assert.ok(second.includes(value), id);
      assert.deepEqual(await figure.locator('figcaption a').evaluateAll(nodes => nodes.map(a => a.getAttribute('href'))),
        [extra.source, extra.license_url]);
      assert.ok(await toggle.evaluate(b => b === document.activeElement));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    if (extras.length) {
      await toggle.press('Enter');
      await img.evaluate(n => n.decode());
      assert.equal(await img.getAttribute('src'), photo.url);
      await back.press('Enter');
      assert.equal(await img.getAttribute('src'), extras.at(-1).url);
      assert.ok(await back.evaluate(b => b === document.activeElement));
      await toggle.press('Enter');
      assert.equal(await img.getAttribute('src'), photo.url);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
  }
  console.log(portraits.length, 'primary and', Object.values(data.additional_portraits).flat().length,
    'additional portraits loaded with matching credits and license links.');
}

(async () => {
  const browser = await chromium.launch();
  try {
    await check(await browser.newPage({viewport:{width:375,height:800}}));
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
