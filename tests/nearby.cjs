// Chromium receives simulated positions only. The local build runs under a secure test origin.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const data=require('../data/directory.json');
const url=process.argv[2] || 'https://chefhub.test/';
const dc={latitude:38.880687,longitude:-76.995035,accuracy:20};
const atl={latitude:33.731687,longitude:-84.384295,accuracy:10};

async function check(browser) {
  const ctx=await browser.newContext({viewport:{width:1280,height:860},geolocation:dc,permissions:['geolocation']});
  const page=await ctx.newPage(), errors=[], requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(6000);
  await page.route('**/*',r=>{
    const address=r.request().url();
    requests.push(address);
    if(address!==url) return r.abort();
    return process.argv[2]?r.continue():r.fulfill({path:path.join(__dirname,'..','index.html'),contentType:'text/html'});
  });
  await page.goto(url);
  const names=()=>page.locator('#cards h3').allTextContents();
  const first=()=>page.locator('#cards h3').first().textContent();
  const resize=async width=>{
    await page.setViewportSize({width,height:800});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow at '+width);
  };
  const locate=async()=>{
    await page.click('#nearLocate');
    await page.waitForSelector('#cards .near-distance');
    await page.waitForFunction(()=>!document.querySelector('#nearLocate').disabled);
  };
  assert.ok(await page.isHidden('#nearPanel'));
  await page.selectOption('#state','TX');
  await page.click('#nearToggle');
  assert.equal(await page.locator('.near-distance').count(),0);
  await locate();
  assert.equal(await page.inputValue('#state'),'');
  assert.equal(await first(),'Rose’s Luxury');
  assert.equal(await page.locator('.near-distance').first().textContent(),'<0.1 mi');
  const tops=await page.locator('.venue-card .venues').evaluateAll(rows=>rows.slice(0,3).map(row=>row.getBoundingClientRect().top));
  assert.equal(new Set(tops).size,1,'Restaurant details line up across the first row');
  const distances=await page.locator('#cards .near-distance').allTextContents();
  const miles=distances.map(t=>parseFloat(t.replace('<','')));
  assert.ok(miles.length>10 && miles.every((n,i)=>n<=10 && (!i||n>=miles[i-1])));
  assert.ok(!(await names()).includes('The Inn at Little Washington'));
  await page.selectOption('#nearRadius','1');
  assert.ok((await names()).length<distances.length);
  await page.click('#mapView');
  await page.waitForSelector('#mapPanel:not([hidden])');
  assert.equal(await page.locator('.map-venue h4').first().textContent(),'Rose’s Luxury');
  await page.click('#places [href="#map/roses-luxury"]');
  await page.waitForSelector('#street iframe');
  await page.click('#chefView');
  assert.equal(await first(),'Aaron Silverman');
  assert.ok(await page.isHidden('#sort'));
  await page.click('#cards .profile-link');
  await page.waitForSelector('#profile:not([hidden])');
  await page.click('.profile-back');
  await page.waitForSelector('#nearPanel:not([hidden])');
  await page.click('#venueView');
  await ctx.setGeolocation(atl);
  await locate();
  assert.deepEqual(await names(),['Talat Market','Southern National']);
  await page.selectOption('#cuisine','Thai');
  assert.deepEqual(await names(),['Talat Market']);
  assert.equal(await page.locator('#cards .profile-link').count(),2);
  await page.selectOption('#cuisine','Indian');
  await page.waitForSelector('#cards .empty');
  await page.selectOption('#cuisine','');
  await page.selectOption('#nearRadius','10');
  for(const width of [1024,961,830,761,760,520,390,375,320]) await resize(width);
  await page.click('#clear');
  assert.ok(await page.isHidden('#nearPanel'));
  assert.equal(await page.locator('#cards .chef-card').count(),data.chefs.length);
  assert.equal(await page.inputValue('#nearRadius'),'10');
  // Test permission denial, unavailable GPS, timeout and answers arriving after cancellation.
  await page.evaluate(()=>{
    window.calls=[];
    Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
      getCurrentPosition(success,failure){window.calls.push({success,failure})}
    }});
  });
  await page.click('#nearToggle');
  assert.equal(await page.evaluate(()=>window.calls.length),0);
  for(const [code,why] of [[1,'denied'],[2,'unavailable'],[3,'timed out']]){
    await page.click('#nearLocate');
    await page.evaluate(code=>window.calls.at(-1).failure({code}),code);
    assert.ok((await page.textContent('#nearMessage')).includes(why));
  }
  await page.click('#nearLocate');
  await page.selectOption('#nearCity','Washington, DC');
  await page.evaluate(coords=>window.calls.at(-1).success({coords}),atl);
  assert.equal(await page.inputValue('#nearCity'),'Washington, DC');
  assert.ok((await names()).includes('Dōgon'));
  assert.ok(!(await names()).includes('Talat Market'));
  await page.click('#nearLocate');
  await page.click('#nearClose');
  await page.evaluate(coords=>window.calls.at(-1).success({coords}),dc);
  assert.equal(await page.locator('.near-distance').count(),0);
  await page.click('#nearToggle');
  await page.evaluate(()=>Object.defineProperty(navigator,'geolocation',{value:undefined}));
  await page.click('#nearLocate');
  assert.match(await page.textContent('#nearMessage'),/unavailable/);
  await page.selectOption('#nearCity','Atlanta, GA');
  assert.ok((await names()).includes('Talat Market'));
  await page.selectOption('#nearRadius','25');
  assert.ok((await names()).includes('The Local Peach'));
  assert.equal((await names()).length,new Set(await names()).size);
  const outputs=JSON.stringify([requests,page.url(),await page.evaluate(()=>[localStorage,sessionStorage])]);
  for(const pos of [dc,atl]) for(const key of ['latitude','longitude']) assert.ok(!outputs.includes(String(pos[key])));
  await page.reload();
  assert.ok(await page.isHidden('#nearPanel'));
  assert.equal(await page.locator('.near-distance').count(),0);
  assert.deepEqual(errors,[]);
  console.log('Near Me passed for simulated DC and Atlanta locations, filters, map pins, consent, city fallback, cancellation, reset and privacy.');
  await ctx.close();
}
(async()=>{
  const browser=await chromium.launch();
  try {await check(browser)} finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
