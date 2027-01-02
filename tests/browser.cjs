// Optional release check. Only Playwright and Chromium are needed for testing.
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { join } = require('node:path');
const { chromium } = require('playwright');
const data = require('../data/directory.json');

const url = process.argv[2] || pathToFileURL(join(__dirname, '..', 'index.html')).href;
const listed = data.affiliations.filter(row => row.status === 'listed');
const distinct = rows => new Set(rows.map(row => row.venue_id)).size;
const locationOf = venue => venue.city + ', ' + venue.state;

async function checkGuides(page) {
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z'));
  await page.route('https://**/*',route=>{
    const target=new URL(route.request().url());
    if(target.hostname==='www.openstreetmap.org') return route.fulfill({body:'Map'});
    return target.origin===new URL(url).origin?route.continue():route.abort();
  });
  await page.goto(url);
  const layout=async width=>{
    await page.setViewportSize({width,height:810});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Guide overflow at '+width);
  };
  const tables=()=>page.locator('#guideResults [data-table]').evaluateAll(nodes=>nodes.map(n=>n.dataset.table).sort());
  const choose=async (view)=>page.locator('#guideTabs a').filter({hasText:view}).click();
  for(const [slug,place,...nearby] of [['houston','Houston, TX'],['new-orleans','New Orleans, LA'],
      ['chicago','Chicago, IL'],['new-york','New York, NY','Brooklyn, NY'],
      ['las-vegas','Las Vegas, NV','Henderson, NV'],
      ['los-angeles','Los Angeles, CA','Venice, CA','Studio City, CA','Playa del Rey, CA',
        'Pacific Palisades, CA','Canoga Park, CA','Malibu, CA'],
      ['austin','Austin, TX'],['nashville','Nashville, TN'],
      ['san-francisco','San Francisco, CA'],
      ['miami','Miami, FL','Miami Beach, FL','Surfside, FL','Coral Gables, FL'],
      ['seattle','Seattle, WA','Bellevue, WA','SeaTac, WA'],['portland','Portland, OR'],
      ['boston','Boston, MA','Cambridge, MA','Somerville, MA'],
      ['philadelphia','Philadelphia, PA','Bala Cynwyd, PA'],
      ['washington-dc','Washington, DC'],['atlanta','Atlanta, GA','Decatur, GA','Norcross, GA'],
      ['dallas-fort-worth','Dallas, TX','Fort Worth, TX','Farmers Branch, TX','Plano, TX'],
      ['denver','Denver, CO','Aurora, CO','Boulder, CO'],
      ['san-diego','San Diego, CA','Carlsbad, CA','Oceanside, CA'],
      ['minneapolis','Minneapolis, MN','Saint Paul, MN']]){
    const places=new Set([place,...nearby]);
    await page.click('#guideLinks a[href="#guide/'+slug+'"]');
    await page.waitForSelector('#guideHub:not([hidden])');
    const state=place.split(', ').at(-1);
    const region=await page.locator('#state option[value="'+state+'"]').innerText();
    assert.notEqual(region,state,'Missing full name for '+state);
    assert.equal(await page.locator('.guide-kicker').textContent(),region+' · City guide');
    const venues=data.venues.filter(v=>places.has(locationOf(v)) && listed.some(a=>a.venue_id===v.id));
    assert.ok(venues.length>0);
    assert.ok(await page.locator('#guideHub .skyline path').count()>3,slug+' skyline');
    assert.deepEqual(await tables(),venues.map(v=>v.id).sort());
    assert.equal(await page.locator('#guideHub .reserve-link').count(),venues.filter(v=>v.reservation).length);
    for(const v of venues){
      const card=page.locator('[data-table="'+v.id+'"]');
      assert.equal(await card.locator('p .source').getAttribute('href'),v.guide_note.source);
      assert.equal(await card.locator('.trip-add').getAttribute('data-trip-add'),'v-'+v.id);
      const chefs=listed.filter(a=>a.venue_id===v.id).map(a=>'#chef/'+a.chef_id);
      assert.deepEqual(await card.locator('.guide-chefs a').evaluateAll(nodes=>nodes.map(a=>a.hash)),chefs);
    }
    for(const width of [1280,800,641,480,375,320]) await layout(width);
    const pin=venues.at(-1).id;
    await page.click('[data-table="'+pin+'"] a[href*="view=map"]');
    await page.waitForSelector('#guidePin');
    assert.equal(await page.inputValue('#guidePin'),pin);
    await layout(320);
    await choose('Events');
    await page.waitForSelector('.guide-calendar');
    const calendarPlace=slug==='miami'?'Miami area, FL':place;
    const local=data.events.filter(e=>(places.has(e.destination)||e.destination===calendarPlace) && e.date>='2026-12-30'.slice(0,e.date.length));
    assert.deepEqual(await page.locator('.guide-event .trip-add').evaluateAll(nodes=>nodes.map(b=>b.dataset.tripAdd)),
      local.map(e=>'e-'+e.id));
    await layout(320);
    await page.click('.guide-calendar a');
    await page.waitForSelector('#eventsHub:not([hidden])');
    assert.equal(await page.inputValue('#eventPlace'),local.length?calendarPlace:'');
    if(local.length){
      for(const [id,fixed] of [['fixedEvents',true],['flexEvents',false]]){
        const expected=local.filter(e=>(e.date.length===10)===fixed);
        if(!expected.length) continue;
        await page.click('#'+id);
        assert.deepEqual(await page.locator('#agenda .trip-add').evaluateAll(nodes=>nodes.map(n=>n.dataset.tripAdd).sort()),
          expected.map(e=>'e-'+e.id).sort());
      }
    }
    await page.click('#eventBack');
    await page.waitForSelector('.guide-calendar');
    await page.click('.guide-top a:first-child');
    await page.waitForSelector('#directory:not([hidden])');
  }
  await page.fill('#q','Tiffany');
  await page.click('#guideLinks a:first-child');
  await page.selectOption('#guideCity','washington-dc');
  await page.waitForSelector('[data-table="dogon"]');
  assert.ok(!(await tables()).includes('inn-little-washington'));
  await page.selectOption('#guide-cuisine','Indian');
  assert.deepEqual(await tables(),['rasika-penn']);
  await page.selectOption('#guideCity','dallas-fort-worth');
  await page.waitForSelector('[data-table="knife-plano"]');
  await page.selectOption('#guide-cuisine','Japanese');
  assert.deepEqual(await tables(),['tatsu-dallas','tei-an']);
  await page.selectOption('#guideCity','denver');
  await page.waitForSelector('[data-table="annette"]');
  await page.selectOption('#guide-cuisine','Steakhouse');
  assert.deepEqual(await tables(),['guard-grace-denver']);
  await page.selectOption('#guideCity','san-diego');
  await page.waitForSelector('[data-table="valle-oceanside"]');
  await page.selectOption('#guide-experience','Omakase');
  assert.deepEqual(await tables(),['soichi']);
  await page.selectOption('#guideCity','minneapolis');
  await page.waitForSelector('[data-table="myriel"]');
  await page.selectOption('#guide-cuisine','Hmong');
  assert.deepEqual(await tables(),['dianes-place','vinai']);
  await page.selectOption('#guideCity','atlanta');
  await page.waitForSelector('[data-table="deer-and-dove"]');
  await page.selectOption('#guide-cuisine','Thai');
  assert.deepEqual(await tables(),['talat-market']);
  assert.equal(await page.locator('[data-table="talat-market"] .guide-chefs a').count(),2);
  await page.selectOption('#guideCity','boston');
  await page.waitForSelector('[data-table="oleana"]');
  await page.selectOption('#guide-cuisine','Middle Eastern');
  assert.deepEqual(await tables(),['oleana','sarma']);
  await page.selectOption('#guideCity','philadelphia');
  await page.waitForSelector('[data-table="vedge"]');
  assert.equal(await page.inputValue('#guide-cuisine'),'');
  await page.selectOption('#guide-cuisine','Vegan');
  assert.deepEqual(await tables(),['vedge']);
  assert.equal(await page.locator('[data-table="vedge"] .guide-chefs a').count(),2);
  await page.selectOption('#guideCity','seattle');
  await page.waitForSelector('[data-table="sushi-kashiba"]');
  await page.selectOption('#guide-experience','Airport dining');
  assert.deepEqual(await tables(),['poke-sea']);
  await page.selectOption('#guideCity','portland');
  await page.waitForSelector('[data-table="kann"]');
  assert.equal(await page.inputValue('#guide-experience'),'');
  await page.selectOption('#guide-cuisine','Thai');
  assert.deepEqual(await tables(),['langbaan','nongs-ankeny']);
  await page.selectOption('#guide-experience','Tasting menu');
  assert.deepEqual(await tables(),['langbaan']);
  await page.selectOption('#guideCity','austin');
  await page.waitForSelector('[data-table="franklin-bbq"]');
  await page.selectOption('#guide-cuisine','Barbecue');
  assert.deepEqual(await tables(),['franklin-bbq','kg-bbq']);
  await page.selectOption('#guideCity','nashville');
  await page.waitForSelector('[data-table="princes-south"]');
  assert.equal(await page.inputValue('#guide-cuisine'),'');
  await page.selectOption('#guide-cuisine','Thai');
  assert.deepEqual(await tables(),['international-market']);
  await page.selectOption('#guideCity','new-york');
  await page.waitForSelector('[data-table="barbuto-brooklyn"]');
  await page.selectOption('#guide-experience','Brunch');
  assert.ok((await tables()).includes('barbuto-brooklyn'));
  await page.selectOption('#guideCity','chicago');
  await page.waitForSelector('[data-table="frontera"]');
  assert.equal(await page.inputValue('#guide-experience'),'');
  await page.selectOption('#guideCity','houston');
  await page.waitForSelector('[data-table="jun"]');
  await page.selectOption('#guide-cuisine','Mexican');
  await page.selectOption('#guide-experience','Brunch');
  assert.deepEqual(await tables(),['caracol','hugos','xochi']);
  await page.selectOption('#guide-price','$$$$');
  assert.equal(await page.locator('.guide-empty').count(),1);
  await page.click('#guideReset');
  await page.selectOption('#guide-experience','Brunch');
  await page.click('[data-table="xochi"] a[href*="view=map"]');
  await page.waitForSelector('#guidePin');
  assert.equal(await page.inputValue('#guidePin'),'xochi');
  await page.selectOption('#guidePin','caracol');
  const link=page.url();
  const frame=new URL(await page.getAttribute('#guideHub iframe','src'));
  const point=data.venues.find(v=>v.id==='caracol').location;
  assert.equal(frame.searchParams.get('marker'),point.latitude+','+point.longitude);
  await page.click('#shareGuide');
  if(url.startsWith('file:')) assert.ok(!(await page.innerText('#guideShare')).includes('file:'));
  else assert.equal(await page.inputValue('#guideShare input'),link);
  await page.click('.guide-chefs a');
  await page.waitForSelector('#profile:not([hidden])');
  await page.click('.profile-back');
  await page.waitForSelector('#guidePin');
  assert.equal(page.url(),link);
  await layout(320);
  await page.click('#guideHub .trip-add');
  await page.fill('#tripName','Houston trip');
  await page.click('#tripDialog [type=submit]');
  await choose('Events');
  await page.click('.guide-event [data-trip-add="e-buboy"]');
  await page.click('#tripDialog [type=submit]');
  await page.click('.trip-nav');
  await page.waitForSelector('#tripsHub .trip-stop');
  assert.equal(await page.locator('.trip-stop').count(),2);
  await page.click('#tripsHub .profile-back');
  await page.waitForSelector('.guide-event');
  await page.click('.guide-top a:first-child');
  assert.equal(await page.inputValue('#q'),'Tiffany');
  await page.goto(link);
  await page.reload();
  await page.waitForSelector('#guidePin');
  assert.deepEqual(await tables(),['caracol']);
  await page.clock.setFixedTime(new Date('2027-01-22T12:00:00Z'));
  await choose('Events');
  await page.waitForSelector('.guide-event');
  assert.equal(await page.locator('.guide-event [data-trip-add="e-hugos-ny27"]').count(),0);
  assert.equal(await page.locator('.guide-event [data-trip-add="e-buboy"]').count(),1);
  await page.goto(url+'#guide/unknown');
  await page.waitForSelector('#directory:not([hidden])');
  assert.deepEqual(errors,[]);
  console.log('All twenty city guides, city switching, filters, maps, profiles, calendar, trips and event expiry passed.');
}

async function checkDining(page) {
  await page.route('https://**/*',route=>
    new URL(route.request().url()).origin===new URL(url).origin?route.continue():route.abort());
  page.setDefaultTimeout(5000);
  await page.goto(url);
  await page.click('#venueView');
  const names=async selector=>(await page.locator(selector).allTextContents()).sort();
  const cards=()=>names('#cards h3');
  const venues=data.venues.filter(v=>v.dining);
  assert.equal(venues.length,distinct(listed));
  for (const [id,field] of [['cuisine','cuisines'],['experience','experiences'],['price','price']]) {
    const values=[...new Set(venues.flatMap(v=>v.dining[field] || 'unknown'))].sort();
    assert.deepEqual(await page.locator('#'+id+' option').evaluateAll(opts=>opts.slice(1).map(o=>o.value).sort()),values);
    for (const value of values) {
      await page.selectOption('#'+id,value);
      const matches=venues.filter(v=>id==='price' ? (v.dining.price || 'unknown')===value :
        v.dining[field].includes(value));
      assert.deepEqual(await cards(),matches.map(v=>v.name).sort(),id+' '+value);
    }
    await page.selectOption('#'+id,'');
  }
  await page.selectOption('#status','former');
  assert.equal(await page.locator('#cards .dining-info').count(),0);
  await page.selectOption('#cuisine','Mexican');
  assert.equal(await page.inputValue('#status'),'all');
  await page.selectOption('#city','Houston, TX');
  await page.selectOption('#price','$$$');
  await page.selectOption('#experience','Brunch');
  await page.selectOption('#booking','SevenRooms');
  const houston=['Caracol','Hugo’s','Xochi'];
  assert.deepEqual(await cards(),houston);
  await page.click('#chefView');
  assert.deepEqual(await names('#cards .venue strong'),houston);
  assert.equal(await page.locator('#cards .chef-event').count(),0);
  // Caracol has seafood, Xochi has a tasting menu. No single branch matches both.
  await page.selectOption('#cuisine','Seafood');
  await page.selectOption('#experience','Tasting menu');
  assert.equal(await page.locator('#cards .empty').count(),1);
  await page.setViewportSize({width:320,height:780});
  await page.click('#mapFilters');
  await page.selectOption('#experience','Brunch');
  await page.click('#mapFilters');
  await page.click('#mapView');
  await page.waitForSelector('#places .map-venue');
  assert.deepEqual(await names('#places h4'),['Caracol']);
  await page.click('[data-remove="cuisine"]');
  assert.deepEqual(await names('#places h4'),houston);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.click('[data-remove="price"]');
  assert.ok(await page.isHidden('#priceGuide'));
  await page.click('#clear');
  for (const id of ['cuisine','price','experience']) assert.equal(await page.inputValue('#'+id),'');
  await page.click('#venueView');
  await page.click('#mapFilters');
  await page.selectOption('#experience','Brunch');
  await page.selectOption('#status','former');
  assert.equal(await page.inputValue('#experience'),'');
  console.log(venues.length,'dining records, all tag and price filters, same-venue matching and mobile map passed.');
}

async function checkBookings(page) {
  await page.route('https://**/*',route=>
    new URL(route.request().url()).origin===new URL(url).origin?route.continue():route.abort());
  page.setDefaultTimeout(5000);
  await page.goto(url);
  const venues = data.venues.filter(v=>v.reservation);
  const targets = subset=>subset.map(v=>v.reservation.url).sort();
  const links = async area=>page.locator(area+' .reserve-link').evaluateAll(nodes=>
    nodes.map(a=>a.getAttribute('href')).sort());
  await page.click('#venueView');
  assert.deepEqual(await links('#cards'),targets(venues));
  assert.ok(await page.locator('#cards .reserve-link').evaluateAll(nodes=>nodes.every(a=>
    a.target==='_blank' && a.relList.contains('noopener') && a.relList.contains('noreferrer'))));
  await page.selectOption('#booking','any');
  assert.equal(await page.locator('#cards article').count(),venues.length);
  for (const provider of new Set(venues.map(v=>v.reservation.provider))) {
    await page.selectOption('#booking',provider);
    assert.deepEqual(await links('#cards'),targets(venues.filter(v=>v.reservation.provider===provider)));
  }
  await page.selectOption('#status','former');
  assert.equal(await page.inputValue('#booking'),'');
  assert.deepEqual(await links('#cards'),[]);
  await page.selectOption('#booking','any');
  await page.click('#chefView');
  assert.ok(await page.locator('#cards article').evaluateAll(cards=>cards.length>0 && cards.every(c=>
    c.querySelector('.reserve-link') && !c.querySelector('.chef-event'))));
  await page.setViewportSize({width:320,height:780});
  await page.click('#mapFilters');
  await page.selectOption('#city','Houston, TX');
  await page.selectOption('#booking','SevenRooms');
  await page.click('#mapFilters');
  const houston=venues.filter(v=>v.city==='Houston' && v.reservation.provider==='SevenRooms');
  assert.equal(houston.length,3);
  assert.deepEqual(await links('#cards'),targets(houston));
  await page.click('#mapView');
  await page.waitForSelector('#places .map-venue');
  assert.deepEqual(await links('#places'),targets(houston));
  await page.click('[data-remove="booking"]');
  assert.deepEqual(await links('#places'),targets(venues.filter(v=>v.city==='Houston')));
  await page.click('#clear');
  await page.goto(url+'#chef/evelyn');
  await page.waitForSelector('#profile .reserve-link');
  assert.equal(await page.getAttribute('#profile .reserve-link','href'),'https://www.opentable.com/restaurant/profile/1250380');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log(venues.length,'reservation targets, provider filters, mobile map and external links passed.');
}


async function checkMobile(page) {
  await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z'));
  page.setDefaultTimeout(4500);
  await page.route('https://**/*', route =>
    new URL(route.request().url()).origin===new URL(url).origin ? route.continue() : route.abort());
  await page.setViewportSize({width:320,height:680});
  await page.goto(url);
  assert.ok(await page.isHidden('#showFilter'));
  const guides = page.locator('#guideLinks a');
  assert.equal(await guides.count(),20);
  for (const width of [360,370,390,441,540,541,760,761,960,961,1199,1200,1320,1480,1920,320]) {
    await page.setViewportSize({width,height:680});
    assert.ok(await guides.evaluateAll(links=>links.every(a=>
      a.scrollWidth<=a.clientWidth && a.getBoundingClientRect().height>=44)), 'City guide links at '+width);
  }
  assert.ok((await page.locator('.chef-card .venue strong').first().boundingBox()).y<680);
  const button=page.locator('#mapFilters');
  for (const tag of ['Hell’s Kitchen winner','Top Chef Masters winner','MasterChef winner','Food Network']) {
    await button.click();
    await page.selectOption('#showFilter',tag);
    await button.click();
    assert.equal(await page.locator('.chef-card').count(),data.chefs.filter(c=>c.tags.includes(tag)).length);
    const chip=tag==='Food Network'?'.chip':'.chip.champ';
    assert.ok(await page.locator('.chef-card '+chip).filter({hasText:tag}).first().isVisible());
    await page.click('[data-remove="show"]');
  }
  const before=await button.boundingBox();
  await button.click();
  assert.equal((await button.boundingBox()).y,before.y);
  await page.selectOption('#showFilter','Top Chef winner');
  await page.selectOption('#sort','alpha');
  await page.keyboard.press('Escape');
  assert.equal(await button.getAttribute('aria-expanded'),'false');
  assert.ok(await button.evaluate(el=>el===document.activeElement));
  assert.equal(await page.locator('#activeChoices button').count(),2);
  assert.equal(await page.locator('.chef-card').count(),data.chefs.filter(c=>c.tags.includes('Top Chef winner')).length);
  await page.click('[data-remove="show"]');
  await page.click('#mapFilters');
  await page.selectOption('#state','LA');
  await page.selectOption('#city','New Orleans, LA');
  await page.click('#mapFilters');
  assert.match(await page.innerText('[data-remove="city"]'),/New Orleans/);
  await page.click('[data-save="ryan-prewitt"]');
  await page.click('#quickSaved');
  assert.equal(await page.locator('.chef-card').count(),1);
  assert.equal(await page.innerText('.chef-card h3'),'Ryan Prewitt');
  await page.setViewportSize({width:1024,height:800});
  await page.waitForSelector('#tabs [data-cat="Saved"][aria-pressed=true]');
  assert.equal(await page.inputValue('#state'),'LA');
  await page.setViewportSize({width:375,height:740});
  await page.click('#clear');
  assert.equal(await page.locator('#activeChoices button').count(),0);
  assert.equal(await page.locator('.chef-card').count(),data.chefs.length);
  await page.evaluate(()=>window.scrollTo(0,2500));
  await page.click('#venueView');
  assert.ok((await page.locator('#q').boundingBox()).y>=60);
  await page.click('#chefView');
  await page.fill('#q','Buboy');
  await page.click('.event-links a[href^="#events"]');
  await page.waitForSelector('#agenda .event-entry');
  assert.match(await page.innerText('#agenda'),/Buboy/);
  await page.click('#eventBack');
  await page.waitForSelector('#directory:not([hidden])');
  assert.equal(await page.inputValue('#q'),'Buboy');
  console.log('Mobile filter drawer, keyboard, favorites, navigation and appearance links passed.');
}


async function checkDiningGroups(page) {
  page.setDefaultTimeout(5000);
  await page.clock.setFixedTime(new Date('2026-12-31T12:00:00Z'));
  await page.route('https://**/*', route =>
    new URL(route.request().url()).origin===new URL(url).origin ? route.continue() : route.abort());
  await page.goto(url);
  const cards=page.locator('#cards .chef-card');
  const ids=()=>cards.locator('[data-save]').evaluateAll(nodes=>nodes.map(n=>n.dataset.save).sort());
  const panel=page.locator('#diningGroups');
  const grouped=data.chefs.filter(c=>!c.memorial && !listed.some(row=>row.chef_id===c.id));
  const choose=key=>panel.locator('[data-group="'+key+'"]').click();
  await cards.locator('.dining-group[data-group="private"]').first().click();
  assert.equal(await page.inputValue('#status'),'private');
  assert.ok(await panel.isVisible());
  await choose('unlisted');
  assert.deepEqual(await ids(),grouped.map(c=>c.id).sort());
  assert.equal(await cards.locator('.reserve-link, a[href^="#map/"]').count(),0);
  for(const [key,info] of Object.entries(data.dining_groups)){
    await choose(key);
    const expected=grouped.filter(c=>c.review.dining_group===key);
    assert.deepEqual(await ids(),expected.map(c=>c.id).sort());
    assert.equal(await cards.locator('.dining-group').count(),expected.length);
    assert.equal(await panel.locator('p').innerText(),info.description);
    if(['private','events','hiatus','lessons'].includes(key)) {
      const links=await cards.locator('.dining-action a').evaluateAll(nodes=>nodes.map(a=>a.href).sort());
      assert.deepEqual(links,expected.map(c=>c.review.action_url).filter(Boolean).sort());
      assert.equal(await cards.locator('.reserve-link, a[href^="#map/"]').count(),0);
    }
  }
  await choose('upcoming');
  await page.fill('#q','Buboy');
  assert.deepEqual(await ids(),['tristen']);
  await cards.locator('.profile-link').click();
  await page.waitForSelector('#profile .dining-group[data-group="upcoming"]');
  await page.click('.profile-back');
  assert.equal(await page.inputValue('#status'),'upcoming');
  await page.fill('#q','');
  await page.selectOption('#booking','any');
  assert.equal(await page.inputValue('#status'),'all');
  await page.selectOption('#status','events');
  assert.equal(await page.inputValue('#booking'),'');
  await page.click('#venueView');
  assert.ok(await panel.isHidden());
  assert.equal(await page.inputValue('#status'),'all');
  await page.click('#chefView');
  await page.setViewportSize({width:320,height:720});
  await page.click('#mapFilters');
  await page.selectOption('#status','unlisted');
  await page.click('#mapFilters');
  await choose('events');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.click('[data-remove="status"]');
  assert.ok(await panel.isHidden());
  assert.equal(await cards.count(),data.chefs.length);
  console.log(grouped.length,'chef profiles matched exactly one dining group. Filters, inquiries and mobile reset passed.');
}

async function checkEvents(page) {
  // Use a fixed date so the release fixtures keep testing event expiry and trip planning.
  await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z'));
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(5000);
  await page.route('https://**/*', route =>
    new URL(route.request().url()).origin === new URL(url).origin ? route.continue() : route.abort());
  await page.goto(url);
  await page.click('#eventsView');
  await page.waitForSelector('#agenda .event-entry');
  const entries = page.locator('#agenda .event-entry');
  const titles = () => entries.locator('h3').allTextContents();
  const checkWidth = async width => {
    await page.setViewportSize({width,height:800});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), 'Calendar overflow at '+width);
  };
  assert.equal(await page.getAttribute('#eventBack','href'),'#');
  for (const width of [320,375,600,760,768,1024,1280]) await checkWidth(width);
  const sources = () => entries.locator('.source').evaluateAll(nodes=>nodes.map(n=>n.href));
  assert.deepEqual(await sources(),data.events.filter(e=>e.date.length===10).map(e=>e.source));
  for(const name of ['Matt Peters','Mathew Peters']){
    await page.fill('#eventSearch',name);
    await page.waitForSelector('#agenda [data-trip-add="e-lyon-bocuse27"]');
    assert.match(await entries.first().innerText(),/coaching Team USA/);
  }
  await page.fill('#eventSearch','');
  const puglia = entries.filter({hasText:'Bountiful Puglia'});
  assert.match(await puglia.locator('.event-access').innerText(),/Fully booked/);
  assert.match(await puglia.locator('.source').innerText(),/Organizer details/);
  if ((await page.innerText('#monthName')).includes('December')) await page.click('#monthNext');
  await page.click('#monthNext');
  assert.match(await page.innerText('#monthName'), /February 2027/);
  assert.equal(await page.inputValue('#eventTo'),'2027-02-28');
  assert.ok((await entries.locator('time').evaluateAll(nodes=>nodes.map(n=>n.dateTime))).every(d=>d.startsWith('2027-02')));
  await page.click('#monthPrev');
  await page.click('#allDates');
  await page.selectOption('#eventPlace','Sun Valley area, ID');
  assert.equal(await entries.count(),3);
  assert.match(await entries.last().innerText(),/Private dinner · Sold out at review/);
  await page.click('[data-day="2027-01-28"]');
  assert.equal(await entries.count(),2);
  const [lunch,dinner] = await titles();
  assert.match(lunch,/Michael Mina/);
  assert.match(dinner,/Wild Winter Feast/);
  const trip = page.url();
  await page.reload();
  assert.deepEqual(await titles(),[lunch,dinner]);
  await page.click('#agenda a[href="#chef/joe-sasto"]');
  await page.waitForSelector('#profile:not([hidden])');
  assert.match(await page.innerText('.profile-back'),/Back to events/);
  await page.click('.profile-save');
  await page.click('.profile-back');
  await page.waitForSelector('#eventsHub:not([hidden])');
  assert.equal(page.url(),trip);
  await page.click('#savedEvents');
  assert.deepEqual(await titles(),[dinner]);
  await page.click('#resetEvents');
  await page.fill('#eventFrom','2027-01-30');
  await page.fill('#eventTo','2027-01-28');
  assert.match(await page.innerText('#eventSummary'),/end date/);
  assert.equal(await entries.count(),0);
  await page.fill('#eventTo','2027-02-25');
  await page.selectOption('#eventKind','Dinner');
  await page.fill('#eventSearch','Shota');
  assert.equal(await entries.count(),1);
  assert.match(await entries.innerText(),/21\+/);
  await page.click('#resetEvents');
  await page.click('#flexEvents');
  assert.deepEqual(await sources(),data.events.filter(e=>e.date.length!==10).map(e=>e.source));
  await checkWidth(320);
  await page.click('#moreEvents');
  await page.selectOption('#eventPlace','New Orleans, LA');
  assert.match(await entries.innerText(),/Members only/);
  await page.click('#fixedEvents');
  assert.equal(await entries.count(),3);
  assert.match(await entries.first().innerText(),/Ryan Prewitt/);
  assert.match(await entries.last().innerText(),/Emeril Lagasse/);
  await page.click('#eventBack');
  await page.click('#eventsView');
  await page.click('#moreEvents');
  await page.selectOption('#eventPlace','Houston, TX');
  await page.click('#moreEvents');
  assert.equal(await page.innerText('#eventChoices'),'Houston, TX');
  assert.equal(await entries.count(),5);
  assert.match(await entries.first().innerText(),/Chef attendance unconfirmed/);
  assert.match(await entries.nth(2).innerText(),/United Cardmembers only/);
  await page.click('#flexEvents');
  assert.match(await entries.innerText(),/Buboy/);
  await page.goto(url+'#chef/nini');
  await page.click('#profile a[href^="#events?"]');
  await page.waitForSelector('#eventsHub:not([hidden])');
  const tournament = entries.filter({hasText:'Tournament of Champions LIVE'});
  assert.equal(await tournament.locator('.event-chefs a').count(),23);
  assert.match(await tournament.innerText(),/21\+/);
  assert.match(await entries.filter({hasText:'Ojai'}).innerText(),/Nini Nguyen/);
  await checkWidth(320);
  await page.click('#flexEvents');
  assert.match(await entries.innerText(),/Supper Club/);
  await page.click('#eventBack');
  await page.waitForSelector('[data-profile-save="nini"]');
  await page.clock.setFixedTime(new Date('2028-01-01T12:00:00Z'));
  await page.goto(url+'#events');
  await page.waitForSelector('#eventsHub:not([hidden])');
  assert.equal(await entries.count(),0);
  await page.click('#flexEvents');
  assert.equal(await entries.count(),data.events.filter(e=>!e.date).length);
  assert.deepEqual(errors,[]);
  console.log('Calendar dates, source links, flexible dates, trip filters, saved chefs, mobile layout and return routes passed.');
}

async function check(page) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(4000);
  // Keep the check offline and exercise the broken-image fallback.
  await page.route('https://*.wikimedia.org/**', route => route.abort());
  await page.route('https://live.staticflickr.com/**', route => route.abort());
  await page.route('https://*.cloudfront.net/thumbs/photos/**', route => route.abort());
  const instagramRequests = [];
  await page.route('https://www.instagram.com/**', route => {
    instagramRequests.push(route.request().url());
    return route.fulfill({contentType:'text/html', body:'<p>Instagram preview</p>'});
  });
  // Verify the requested marker without loading external maps for every restaurant.
  await page.route('https://www.openstreetmap.org/export/embed.html*', route =>
    route.fulfill({contentType:'text/html', body:'<p>Street map</p>'}));
  const cards = page.locator('#cards article');
  const names = () => page.locator('#cards .profile-link').allTextContents();
  const layout = async () => assert.ok(await page.evaluate(() =>
    document.documentElement.scrollWidth <= innerWidth), 'Horizontal overflow at ' + page.url());

  await page.goto(url);
  assert.deepEqual(errors, []);
  assert.deepEqual(JSON.parse(await page.textContent('#data')), data);
  assert.equal(await cards.count(), data.chefs.length);
  assert.equal(await page.textContent('#nVenues'), String(distinct(listed)));
  for (const width of [320, 375, 390, 721, 768, 965, 1280, 1286, 1366, 1440, 1920]) {
    await page.setViewportSize({ width, height: 820 });
    await layout();
    const broken = await page.locator('.cardtop h3 a').evaluateAll(links => links.filter(link => {
      const range = document.createRange();
      const heart = link.closest('.cardtop').querySelector('.save').getBoundingClientRect();
      const parts = [...link.querySelectorAll('span')];
      if (parts.map(el=>el.textContent).join(' ') !== link.textContent) return true;
      return parts.some(part => {
        range.selectNodeContents(part);
        return range.getClientRects().length !== 1 || range.getBoundingClientRect().right > heart.left;
      });
    }).map(link => link.textContent));
    assert.deepEqual(broken, [], 'Name splits or overlaps at ' + width + ' px');
    const misaligned = await cards.evaluateAll(nodes => {
      const rows = new Map(), problems = [];
      for (const card of nodes) {
        const y = Math.round(card.getBoundingClientRect().top);
        if (!rows.has(y)) rows.set(y, new Map());
        const positions = rows.get(y);
        for (const selector of ['.monogram','h3','.save','.chips','.venues',
          '.venues > .venue strong','.venues > .venue .review-line',
          '.venues > .venue .venue-actions','.cardfooter']) {
          const part = card.querySelector(selector);
          if (!part) continue;
          const top = part.getBoundingClientRect().top;
          if (!positions.has(selector)) positions.set(selector,top);
          if (Math.abs(top - positions.get(selector)) > 1) {
            problems.push([card.querySelector('h3').textContent,selector]);
          }
        }
      }
      return problems;
    });
    assert.deepEqual(misaligned, [], 'Card rows drift at ' + width + ' px');
  }
  const tiffany = cards.filter({has:page.locator('[data-save="tiffany-derry"]')});
  const extra = tiffany.locator('details').filter({hasText:'Radici'});
  assert.equal(await extra.locator('.venue').first().isVisible(), false);
  await extra.locator('summary').click();
  assert.ok(await extra.locator('.venue').first().isVisible());
  await extra.locator('summary').click();
  await page.fill('#q', 'Tiffany Derry');
  assert.ok(await extra.locator('.venue').first().isVisible());
  await page.fill('#q','Radici');
  assert.match(await tiffany.locator('.venue strong').first().textContent(), /Radici/);
  await page.fill('#q', 'Gate 115');
  assert.deepEqual(await names(), ['Claudette Zepeda']);
  await page.click('#clear');
  await page.selectOption('#state', 'CT');
  await page.selectOption('#city', 'Greenwich, CT');
  assert.ok((await names()).includes('Harold Dieterle'));
  await page.click('#clear');
  await page.fill('#q', 'Bourbon Steak');
  assert.ok((await names()).includes('Adam Sobel'));
  await page.selectOption('#status', 'listed');
  assert.ok((await names()).includes('Michael Mina'));
  assert.ok(!(await names()).includes('Adam Sobel'));
  await page.click('#clear');
  await page.click('#nextNews');
  assert.equal(await page.textContent('#toggleNews'), 'Play');
  await page.click('#prevNews');
  assert.equal(await page.getAttribute('#headlines .current a', 'href'), data.news[0].source);
  await page.click('#schedule summary');
  const upcoming = await page.evaluate(() => liveEvents());
  const eventCards = await page.locator('.chef-card:has(.chef-event)').evaluateAll(nodes =>
    nodes.map(card => [card.querySelector('.save').dataset.save, card.querySelector('.chef-event a').href]));
  const expectedEvents = data.chefs.filter(c => !listed.some(a => a.chef_id === c.id))
    .map(c => {
      const events = upcoming.filter(e => e.chef_ids.includes(c.id));
      return [c.id, (events.find(e => e.date.length===10) || events[0])?.source];
    }).filter(([,source]) => source);
  assert.deepEqual(eventCards.sort(), expectedEvents.sort());
  assert.deepEqual(await page.locator('#appearances li > a').evaluateAll(a => a.map(n => n.href)),
    upcoming.map(e => e.source));
  assert.deepEqual(await page.evaluate(() => liveEvents(new Date('2099-01-01')).map(e => e.date)),
    data.events.filter(e => !e.date).map(e => e.date));
  assert.deepEqual(await page.evaluate(() => [
    dateLabel('2027-02'),
    ...['2027-03-01T07:59:00Z','2027-03-01T08:00:00Z'].map(t =>
      liveEvents(new Date(t)).some(e => e.date === '2027-02' && e.chef_ids.includes('mei')))
  ]), ['Through Feb 2027', true, false]);
  await page.click('#schedule summary');
  for (const [state, city, query, chef, source] of [
    ['LA','New Orleans, LA','Dac Biet','Nini Nguyen','https://chefnininguyen.com/dacbietsupperclub'],
    ['TX','Houston, TX','Buboy','Tristen Epps','https://www.opentable.com/r/buboy-houston']
  ]) {
    await page.selectOption('#state', state);
    await page.selectOption('#city', city);
    const event = cards.filter({hasText:chef}).locator('.chef-event');
    assert.equal(await event.locator('a[target=_blank]').getAttribute('href'), source);
    await page.fill('#q', query);
    assert.deepEqual(await names(), [chef]);
    if (state==='LA') {
      assert.match(await event.innerText(), /Members only/);
      assert.equal(await cards.locator('.venue').count(), 0);
      await page.selectOption('#state', 'TX');
      assert.equal(await cards.count(), 0);
    }
    await page.selectOption('#status','listed');
    assert.equal(await cards.count(), 0);
    await page.click('#clear');
  }
  if (upcoming.some(e => e.source==='https://www.malibufoodandwine.com/founders')) {
    await page.fill('#q', 'Malibu Food');
    assert.deepEqual(await names(), ['Marcel Vigneron']);
    await page.click('#clear');
  }
  await page.fill('#q','South Carolina');
  assert.ok((await names()).includes('Michael Mina'));
  await page.selectOption('#status','listed');
  assert.ok(!(await names()).includes('Adam Sobel'));
  assert.equal(await page.locator('.chef-event').count(),0);
  await page.click('#clear');
  await page.fill('#q', '420 E 20th');
  assert.deepEqual((await names()).sort(), ['Evelyn García','Henry Lu']);
  assert.equal(await page.locator('#cards .award').count(), 2);
  await page.fill('#q','Michelin');
  assert.ok((await names()).includes('Eric Ripert'));
  await page.click('#clear');
  await page.click('#venueView');
  assert.equal(await cards.count(), data.venues.length);
  assert.equal(await page.locator('#cards .venue').count(), data.affiliations.length);
  assert.ok(await page.isHidden('#sort'));
  await page.selectOption('#status', 'listed');
  assert.equal(await cards.count(), distinct(listed));
  await page.selectOption('#status', 'former');
  assert.equal(await cards.count(), distinct(data.affiliations.filter(a => a.status === 'former')));
  assert.equal(await page.locator('#cards a[href*="google.com/maps"]').count(), 0);
  await page.click('#clear');
  console.log('Directory, totals, venue grouping, status filters and responsive widths passed.');

  for (const tag of ['TOC champion', 'TOC qualifier', 'TOC judge', 'TOC alum', 'America’s Culinary Cup', 'Iron Chef', 'Top Chef winner', 'Top Chef runner-up', '24 in 24 winner', '24 in 24 runner-up', 'The Final Table winner', 'Chopped Grand Champion', 'Top Chef Masters winner', 'Hell’s Kitchen winner', 'MasterChef winner', 'Food Network', 'Top Chef alum', 'Culinary icon']) {
    await page.click('[data-cat="' + tag + '"]');
    const expected = data.chefs.filter(c => c.tags.includes(tag) ||
      (tag === 'TOC alum' && c.tags.includes('TOC champion')) ||
      (tag === 'Top Chef alum' && c.tags.includes('Top Chef winner')));
    assert.deepEqual((await names()).sort(), expected.map(c => c.name).sort(), tag);
  }
  await page.click('#clear');
  for(const query of ["Hell's Kitchen winner",'Hell’s Kitchen winner','hells kitchen winner']){
    await page.fill('#q', query);
    assert.equal(await cards.count(),data.chefs.filter(c=>c.tags.includes('Hell’s Kitchen winner')).length);
  }
  await page.fill('#q', '24 in 24 runners up');
  assert.deepEqual((await names()).sort(), ['Alex Stupak','Bryan Voltaggio','Carlos Anthony']);
  await page.fill('#q', '@leeannewong');
  assert.deepEqual(await names(), ['Lee Anne Wong']);
  for (const query of ['Dook Chase', 'Edgar Chase IV']) {
    await page.fill('#q', query);
    const chase = cards.filter({has:page.locator('[data-save="dook-chase"]')});
    assert.equal(await chase.locator('.monogram').textContent(), 'EC');
  }
  await page.fill('#q', 'Brooke Williamson');
  assert.ok(await cards.locator('.chip.runner').isVisible());
  assert.ok(await cards.locator('.chip.champ').filter({hasText:'Top Chef winner'}).isVisible());
  await page.click('#clear');
  await page.selectOption('#sort', 'alpha');
  const sorted = await names();
  assert.deepEqual(sorted, [...sorted].sort((a, b) => a.localeCompare(b)));
  await page.selectOption('#sort', 'venues');
  const counts = await cards.evaluateAll(nodes => nodes.map(n => n.querySelectorAll('.venue').length));
  assert.deepEqual(counts, [...counts].sort((a, b) => b - a));
  await page.click('[data-cat="America’s Culinary Cup"]');
  for (const name of ['Matt Peters', 'Philip Tessier', 'Chris Morgan', 'Beverly Kim']) {
    assert.ok((await names()).includes(name), name);
  }
  await page.fill('#q', 'Phillip Tessler');
  assert.deepEqual(await names(), ['Philip Tessier']);
  await page.click('#clear');
  await page.fill('#q', 'Louisiana');
  assert.ok((await names()).includes('Nina Compton'));
  assert.ok((await names()).includes('Cory Bahr'));
  await page.fill('#q', 'Arizona');
  assert.ok((await names()).includes('Aaron May'));
  await page.fill('#q', 'Dragon Tiger Noodle');
  assert.deepEqual(await names(), ['Jet Tila']);
  assert.equal(await page.locator('#cards .venue').count(), 3);
  await page.fill('#q', 'Gate D9');
  assert.deepEqual(await names(), ['Cat Cora']);
  await page.click('#clear');
  await page.fill('#q', 'aaron sanchez');
  assert.deepEqual(await names(), ['Aarón Sánchez']);
  await page.fill('#q', 'no_such_chef');
  assert.ok(await page.isVisible('#cards .empty'));
  await page.fill('#q', 'Roots Southern Table');
  assert.deepEqual(await names(), ['Tiffany Derry']);
  await page.click('#clear');
  await page.selectOption('#state', 'TX');
  await page.selectOption('#city', 'Farmers Branch, TX');
  assert.deepEqual(await names(), ['Tiffany Derry']);
  await page.selectOption('#state', 'CA');
  assert.equal(await page.inputValue('#city'), '');
  for (const button of await page.locator('[data-city]').all()) {
    const city = await button.getAttribute('data-city');
    await button.click();
    const venues = data.venues.filter(v => locationOf(v) === city && listed.some(a => a.venue_id === v.id));
    assert.deepEqual((await page.locator('#cards h3').allTextContents()).sort(), venues.map(v => v.name).sort());
  }
  console.log('Categories, sorting, search, cities and destinations passed.');

  await page.click('#clear');
  await page.fill('#q', 'Tiffany Derry');
  await page.click('.profile-link');
  await page.waitForSelector('#profile:not([hidden])');
  await page.click('.profile-save');
  await page.click('.profile-back');
  await page.waitForSelector('#directory:not([hidden])');
  assert.equal(await page.inputValue('#q'), 'Tiffany Derry');
  assert.ok(await page.evaluate(() => scrollY > 0));
  await page.reload();
  await page.click('[data-cat="Saved"]');
  assert.deepEqual(await names(), ['Tiffany Derry']);
  await page.click('[data-save="tiffany-derry"]');
  assert.equal(await cards.count(), 0);
  console.log('Profile navigation, return to results and persisted favorites passed.');

  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(url + '#chef/tiffany-derry');
  await page.reload();
  assert.equal(await page.textContent('.profile-name'), 'Tiffany Derry');
  assert.deepEqual(instagramRequests, []);
  await page.click('.posts');
  await page.frameLocator('.post-preview iframe').getByText('Instagram preview').waitFor();
  assert.deepEqual(instagramRequests, ['https://www.instagram.com/mastercheftd/embed/']);
  assert.equal(await page.getAttribute('.post-preview .source','href'), 'https://www.instagram.com/mastercheftd/');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.post-preview iframe', {state:'detached'});
  assert.ok(await page.locator('.posts').evaluate(n => n === document.activeElement));
  for (const chef of data.chefs) {
    await page.goto(url + '#chef/' + chef.id);
    await page.waitForSelector('[data-profile-save="' + chef.id + '"]');
    assert.equal(await page.textContent('.profile-name'), chef.name);
    const review = page.locator('#profile .dining-review');
    assert.equal(await review.count(), chef.review ? 1 : 0);
    const action = page.locator('#profile .dining-action a');
    assert.equal(await action.count(), chef.review?.action_url ? 1 : 0);
    if (chef.review) {
      if (chef.review.action_url) {
        assert.ok(await action.isVisible());
        assert.equal(await action.getAttribute('href'), chef.review.action_url);
        assert.ok((await action.innerText()).includes(chef.review.action));
      }
      const evidence = chef.review.source === chef.review.action_url ? [] : [chef.review.source];
      assert.deepEqual(await review.locator('a').evaluateAll(links=>links.map(a=>a.getAttribute('href'))), evidence);
      assert.ok((await review.innerText()).includes(chef.review.reviewed_on));
      assert.ok((await page.innerText('#profile .research')).includes(chef.note));
    }
    assert.equal(await page.locator('#profile .profile-section:not(.past-events) .appearances li').count(),
      upcoming.filter(e => e.chef_ids.includes(chef.id)).length);
    const history = page.locator('#profile .past-events');
    const past = data.past_events.filter(e => e.chef_ids.includes(chef.id));
    assert.equal(await history.count(), past.length ? 1 : 0);
    if (past.length) {
      assert.deepEqual(await history.locator('a').evaluateAll(links=>links.map(a=>a.href)), past.map(e=>e.source));
      assert.equal(await history.locator('button, [data-trip-add], .reserve-link').count(), 0);
      assert.ok((await history.innerText()).includes(past[0].title));
    }
    assert.deepEqual(await page.locator('.profile-hero .award').evaluateAll(a => a.map(n => n.href)),
      (chef.awards || []).map(a => a.source));
    assert.equal(await page.title(), chef.name + ' — Chef Hub');
    const hero = page.locator('.profile-hero');
    assert.equal(await hero.locator('.posts').count(), chef.instagram ? 1 : 0);
    assert.deepEqual(await hero.locator('.instagram').evaluateAll(nodes => nodes.map(n=>n.href)),
      chef.instagram ? ['https://www.instagram.com/' + chef.instagram + '/'] : []);
    if (chef.food_network) {
      const show = hero.locator('a.chip').filter({hasText: 'Food Network · ' + chef.food_network.show});
      assert.equal(await show.getAttribute('href'), chef.food_network.source);
    }
    for (const result of chef.results || []) {
      const stamp = hero.getByRole('link', {name: result.tag + ', season ' + result.season + ', view source'});
      assert.equal(await stamp.getAttribute('href'), result.source);
      assert.ok(await stamp.isVisible());
    }
    assert.ok(await page.isHidden('.hero'));
    await page.waitForSelector('.profile-portrait .placeholder:visible');
    const bio = page.locator('.photo-bio a');
    assert.deepEqual(await bio.evaluateAll(a => a.map(n => n.getAttribute('href'))),
      data.photo_pages[chef.id] ? [data.photo_pages[chef.id]] : []);
    const extras=data.additional_portraits[chef.id] || [];
    for(let i=0;i<extras.length;i++){
      await page.click('[data-switch-photo="1"]');
      await page.waitForSelector('.profile-portrait .placeholder:visible');
      assert.equal(await page.innerText('.photo-nav span'), 'Photo '+(i+2)+' of '+(1+extras.length));
    }
    await layout();
    const rows = data.affiliations.filter(a => a.chef_id === chef.id);
    const actual = await page.locator('#profile article').evaluateAll(nodes => nodes.map(n => ({
      venue: n.querySelector('h3').textContent,
      status: n.querySelector('.status').classList[1],
      sources: [...n.querySelectorAll('a')].map(a => a.getAttribute('href'))
    })));
    assert.equal(actual.length, rows.length);
    for (const row of rows) {
      const venue = data.venues.find(v => v.id === row.venue_id);
      const sources = [...(venue.awards || []).map(a => a.source), row.source, venue.source];
      if (row.status === 'listed' && venue.dining) {
        sources.splice((venue.awards || []).length,0,venue.dining.source,...[venue.dining.price_source].filter(Boolean));
      }
      if (row.status === 'listed' && venue.location) sources.push('#map/' + venue.id);
      if (row.status === 'listed') sources.push('https://www.google.com/maps/search/?api=1&query=' +
        encodeURIComponent(venue.name + ' ' + (venue.location?.address || locationOf(venue)) + ' USA'));
      if (row.status === 'listed' && venue.reservation) sources.push(venue.reservation.url);
      assert.ok(actual.some(card => card.venue === venue.name && card.status === row.status &&
        JSON.stringify(card.sources) === JSON.stringify(sources)), chef.name + ' / ' + venue.name);
    }
  }
  await page.goto(url + '#chef/unknown-id');
  await page.waitForSelector('#directory:not([hidden])');
  await page.setViewportSize({ width: 1360, height: 950 });
  await page.click('.open-map');
  await page.waitForSelector('#mapPanel:visible');
  const expected = new Map();
  for (const v of data.venues.filter(v => listed.some(a => a.venue_id === v.id))) {
    const key = locationOf(v);
    if (!expected.has(key)) expected.set(key, []);
    expected.get(key).push(v);
  }
  const pinCount = () => page.locator('.pin').evaluateAll(nodes =>
    nodes.reduce((sum, node) => sum + Number(node.textContent), 0));
  assert.equal(await pinCount(), distinct(listed));
  const destinations = await page.locator('.place-row').evaluateAll(nodes => nodes.map(n => n.dataset.place));
  assert.deepEqual(destinations.sort(), [...expected.keys()].sort());
  for (const name of destinations) {
    await page.click('[data-place="' + name + '"]');
    const records = expected.get(name);
    assert.deepEqual((await page.locator('.map-venue h4').allTextContents()).sort(), records.map(v => v.name).sort());
    const reservations = await page.locator('.map-venue .reserve-link').evaluateAll(nodes => nodes.map(a => a.href));
    assert.deepEqual(reservations.sort(),records.flatMap(v => v.reservation ? [v.reservation.url] : []).sort());
    const chefs = listed.filter(a => records.some(v => v.id === a.venue_id)).map(a => '#chef/' + a.chef_id);
    const links = await page.locator('.map-venue .profile-link').evaluateAll(nodes => nodes.map(n => n.hash));
    assert.deepEqual(links.sort(), chefs.sort());
    assert.equal(await page.locator('.map-venue a[href*="google.com/maps"]').count(), records.length);
    await page.click('.place-back');
  }
  for (const pin of await page.locator('.pin').all()) {
    await pin.click();
    const sidebar = await page.locator('#places').evaluate(el =>
      el.querySelectorAll('.map-venue').length || [...el.querySelectorAll('.place-row small')].reduce((s, n) => s + Number(n.textContent), 0));
    assert.equal(sidebar, Number(await pin.textContent()));
    await page.click('.place-back');
  }
  for (const term of ['Houston', 'Louisiana']) {
    await page.fill('#q', term);
    assert.ok(await pinCount() >= 8);
  }
  await page.fill('#q', 'Matt Peters');
  assert.equal(await pinCount(), 0);
  await page.click('#clear');
  const groups = await page.locator('.pin').count();
  await page.click('#zoomIn');
  assert.ok(await page.locator('.pin').count() > groups);
  assert.equal(await pinCount(), distinct(listed));
  await page.click('#fitMap');
  assert.equal(await page.locator('.pin').count(), groups);
  await page.click('[data-place="Farmers Branch, TX"]');
  await page.locator('.map-venue .profile-link').first().click();
  await page.waitForSelector('#profile:not([hidden])');
  await page.click('.profile-back');
  await page.waitForSelector('#mapPanel:visible');
  assert.equal(await page.locator('.map-venue').count(), 2);
  await page.fill('#q', 'Mei Lin');
  assert.equal(await pinCount(), 0);
  await page.click('#clear');
  await page.fill('#q', 'Wye Oak Tavern');
  assert.equal(await pinCount(), 1);
  assert.equal(await page.locator('.map-venue .profile-link').count(), 2);
  await page.click('#clear');
  await page.click('[data-cat="TOC judge"]');
  const judges = data.chefs.filter(c => c.tags.includes('TOC judge'));
  assert.equal(await pinCount(), distinct(listed.filter(a => judges.some(c => c.id === a.chef_id))));
  await page.click('#clear');
  await page.reload();
  await page.waitForSelector('#mapPanel:visible');
  for (const width of [390, 320]) {
    await page.setViewportSize({width, height: 700});
    await page.waitForFunction(() => document.querySelector('.pin').offsetWidth === 28);
    await layout();
    assert.equal(await pinCount(), distinct(listed));
    await page.locator('#viewport').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.querySelectorAll('.pin')].every(pin => {
      const box = pin.getBoundingClientRect();
      return document.elementFromPoint(box.x + box.width/2, box.y + box.height/2) === pin;
    }));
    await page.click('#mapFilters');
    await page.selectOption('#state', 'TX');
    await page.selectOption('#city', 'Farmers Branch, TX');
    assert.equal(await pinCount(), 2);
    await page.click('#clear');
    await page.click('#mapFilters');
  }
  await page.click('#venueView');
  assert.equal(await cards.count(), data.venues.length);
  assert.ok(await page.isHidden('#mapPanel'));
  const locations = data.venues.filter(v => v.location);
  assert.ok(locations.length);
  for (const v of locations) {
    assert.ok(listed.some(row => row.venue_id === v.id));
    await page.goto(url + '#map/' + v.id);
    await page.waitForSelector('#places a[aria-current][href="#map/' + v.id + '"]');
    const embed = new URL(await page.getAttribute('#street iframe', 'src'));
    assert.equal(embed.origin, 'https://www.openstreetmap.org');
    assert.equal(embed.searchParams.get('marker'), [v.location.latitude,v.location.longitude].join(','));
    assert.equal(await page.textContent('.street-head p'), v.location.address);
    assert.equal(await page.textContent('.street-head h3'), v.name);
    await layout();
  }
  await page.goto(url + '#map/roots-table');
  await page.reload();
  await page.click('#street .place-back');
  await page.waitForSelector('#street[hidden]', {state:'attached'});
  await page.fill('#q', '12990 Bee');
  assert.equal(await pinCount(), 1);
  await page.click('#places .pin-link');
  await page.waitForSelector('#street iframe');
  assert.equal(await page.textContent('.street-head h3'), 'Radici Wood-Fired Grill');
  await page.click('#places .profile-link');
  await page.click('.profile-back');
  await page.waitForSelector('#street iframe:visible');
  assert.equal(await page.textContent('.street-head h3'), 'Radici Wood-Fired Grill');
  await page.fill('#q', 'unmatched search');
  assert.equal(await page.locator('#street iframe').count(), 0);
  assert.equal(new URL(page.url()).hash, '#map');
  await page.goto(url + '#map/sweet');
  assert.equal(await page.locator('#street iframe').count(), 0);
  console.log(locations.length, 'street addresses, markers, search and navigation passed.');
  console.log(expected.size, 'destinations, grouped markers, zoom, chef links, filters and mobile map passed.');
  assert.deepEqual(errors, []);
  console.log(data.chefs.length, 'profiles and', data.affiliations.length, 'affiliations passed, including links and portrait fallback.');
}

(async () => {
  const browser = await chromium.launch();
  try {
    await checkGuides(await browser.newPage());
    await checkEvents(await browser.newPage());
    await checkMobile(await browser.newPage());
    await checkDiningGroups(await browser.newPage());
    await checkDining(await browser.newPage());
    await checkBookings(await browser.newPage());
    await check(await browser.newPage());
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
