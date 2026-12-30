// Run against the generated file or pass a served preview URL as the first argument.
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { join } = require('node:path');
const { chromium } = require('playwright');
const url = process.argv[2] || pathToFileURL(join(__dirname,'..','index.html')).href;
const errors = [];

async function pageFor(browser) {
  const context=await browser.newContext({viewport:{width:375,height:850}});
  const page=await context.newPage();
  page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(4500);
  await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z'));
  await page.route('https://**/*', route=>
    new URL(route.request().url()).origin===new URL(url).origin ? route.continue() : route.abort());
  return page;
}
async function run(browser){
  const p=await pageFor(browser);
  const submit=()=>p.click('#tripDialog [type=submit]');
  const stopCount=()=>p.locator('.trip-stop').count();
  async function layout(width) {
    await p.setViewportSize({width,height:840});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow at '+width);
  }
  async function add(key){
    await p.locator('[data-trip-add="'+key+'"]:visible').first().click();
    await submit();
  }
  await p.goto(url);
  await p.click('.trip-nav');
  await p.waitForSelector('#newTrip');
  assert.equal(await stopCount(),0);
  await p.click('#tripVenues');
  await p.fill('#q','Jūn');
  await p.click('[data-trip-add="v-jun"]');
  await p.fill('#tripName','Private weekend <TX> & LA');
  await submit();
  await p.goto(url+'#chef/ryan-prewitt');
  await p.waitForSelector('#profile:not([hidden])');
  await p.click('.profile-save');
  await add('v-peche');
  await add('e-smoke-symposium27');
  await p.goto(url+'#events?place=Houston%2C+TX');
  await p.waitForSelector('#eventsHub:not([hidden])');
  await add('e-united-bludorn27');
  await p.click('#flexEvents');
  await add('e-buboy');
  await p.click('.trip-nav');
  await p.waitForSelector('#tripSelect');
  assert.equal(await stopCount(),5);
  await p.fill('[data-visit="v-jun"]','2027-01-18');
  await p.waitForSelector('.trip-day');
  await p.reload();
  assert.equal(await p.inputValue('[data-visit="v-jun"]'),'2027-01-18');
  assert.equal(await p.innerText('.trip-banner h2'),'Private weekend <TX> & LA');
  assert.equal(await p.locator('.trip-stop h3').first().innerText(),'Jūn');
  assert.match(await p.locator('.trip-stop').first().locator('.dining-info').innerText(),/Latin American/);
  assert.equal(await p.locator('.trip-stop:has-text("Buboy") .dining-info').count(),0);
  assert.match(await p.innerText('#tripsHub'),/United Cardmembers only/);
  assert.deepEqual(await p.locator('#tripsHub .reserve-link').evaluateAll(links=>links.map(a=>a.href)),
    ['https://www.opentable.com/restaurant/profile/1250380','https://resy.com/cities/new-orleans-la/venues/peche']);
  assert.equal(await p.locator('.trip-stop:has-text("Buboy") .reserve-link').count(),0);
  for (const width of [320,375,760,768,1200]) await layout(width);
  const [download]=await Promise.all([p.waitForEvent('download'),p.click('#exportTrip')]);
  const ics=require('node:fs').readFileSync(await download.path(),'utf8');
  assert.ok(ics.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
  assert.equal(ics.match(/BEGIN:VEVENT/g).length,3);
  assert.match(ics,/DTSTART:20270120T003000Z/);
  assert.match(ics,/DTSTART;VALUE=DATE:20270118/);
  assert.match(ics,/SUMMARY:Jūn/);
  assert.doesNotMatch(ics,/Private weekend|Buboy/);
  await p.click('#shareTrip');
  const link=new URL(await p.getAttribute('#tripDialog a','href'),url);
  assert.equal(link.hash,'#trips?stops=v-jun,v-peche,e-smoke-symposium27,e-united-bludorn27,e-buboy');
  if (url.startsWith('http')) assert.equal(await p.inputValue('#shareURL'),link.href);
  if (url.startsWith('http')) {
    await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:null}));
    await submit();
    assert.match(await p.innerText('#shareMessage'),/Copy the selected link/);
  }
  await p.keyboard.press('Escape');
  const guest=await pageFor(browser);
  await guest.goto(link.href);
  assert.equal(await guest.locator('.trip-stop').count(),5);
  assert.ok(await guest.isHidden('[data-visit]'));
  assert.equal(await guest.evaluate(()=>localStorage.length),0);
  await guest.click('#copyTrip');
  await guest.fill('#tripName','Guest list');
  await guest.click('#tripDialog [type=submit]');
  await guest.waitForSelector('#tripSelect');
  assert.equal(await guest.inputValue('[data-visit="v-jun"]'),'');
  await guest.goto(url+'#trips?stops=v-jun,v-jun,v-unknown,%3Ch1%3ETest');
  await guest.waitForSelector('#copyTrip');
  assert.equal(await guest.locator('.trip-stop').count(),1);
  await guest.close();
  await p.click('#tripMap');
  await p.waitForSelector('#tripMapBar');
  assert.match(await p.innerText('#count'),/^2 listed venues/);
  await p.click('[data-place="New Orleans, LA"]');
  await p.click('#places .pin-link');
  await p.waitForSelector('#street iframe');
  assert.equal(await p.innerText('.street-head h3'),'Pêche Seafood Grill');
  await p.click('#fullMap');
  const {affiliations}=JSON.parse(await p.textContent('#data'));
  const total=new Set(affiliations.filter(a=>a.status==='listed').map(a=>a.venue_id)).size;
  assert.match(await p.innerText('#count'),new RegExp('^'+total+' listed venues'));
  await p.click('.trip-nav');
  await p.click('#renameTrip');
  await p.fill('#tripName','Bayou');
  await submit();
  await p.click('#newTrip');
  await p.fill('#tripName','Bayou');
  await submit();
  assert.match(await p.innerText('#tripError'),/different/);
  await p.fill('#tripName','Second');
  await submit();
  assert.equal(await stopCount(),0);
  await p.selectOption('#tripSelect','0');
  assert.equal(await stopCount(),5);
  await p.click('[data-remove-stop="v-jun"]');
  assert.equal(await stopCount(),4);
  await p.goto(url+'#chef/ryan-prewitt');
  await add('v-peche');
  await p.waitForSelector('#tripSelect');
  assert.equal(await stopCount(),4);
  await p.clock.setFixedTime(new Date('2028-02-01T12:00:00Z'));
  await p.reload();
  assert.match(await p.innerText('#tripsHub'),/Past event/i);
  assert.ok(await p.isHidden('#exportTrip'));
  await p.click('#deleteTrip');
  await p.keyboard.press('Escape');
  assert.equal(await stopCount(),4);
  await p.click('#deleteTrip');
  await submit();
  assert.equal(await stopCount(),0);
  assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.chefHubFavorites)),['ryan-prewitt']);
  if(url.startsWith('http')){
    const second=await p.context().newPage();
    await second.route('https://**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
    await second.goto(url+'#trips');
    await second.click('#newTrip');
    await second.fill('#tripName','Synced');
    await second.click('#tripDialog [type=submit]');
    await p.waitForSelector('.trip-banner h2:text("Synced")');
    await second.close();
  }
  const restricted=await pageFor(browser);
  await restricted.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('no storage')}}));
  await restricted.goto(url+'#trips');
  await restricted.click('#newTrip');
  await restricted.fill('#tripName','Session only');
  await restricted.click('#tripDialog [type=submit]');
  assert.match(await restricted.innerText('.trip-warning'),/storage unavailable/);
  assert.equal(await restricted.innerText('.trip-banner h2'),'Session only');
  await restricted.close();
  assert.deepEqual(errors,[]);
  console.log('Trips, favorites, visit dates, filtered map, sharing, imports and calendar file passed.');
}
(async()=>{
  const b=await chromium.launch();
  try {await run(b)} finally {await b.close()}
})().catch(e=>{console.error(e,errors);process.exitCode=1});
