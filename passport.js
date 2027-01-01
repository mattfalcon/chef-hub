// A visit is a personal record, independent of the public trip catalog and trip links.
const passport = (() => {
  const key='chefHubPassport.v1', hub=$('passportHub'), dialog=$('visitDialog');
  const people=new Map();
  for(const a of d.affiliations) if(a.status==='listed'){
    if(!people.has(a.venue_id)) people.set(a.venue_id,[]);
    people.get(a.venue_id).push(a.chef_id);
  }
  const restaurants=[...people.keys()].map(id=>venues.get(id)).sort((a,b)=>a.name.localeCompare(b.name));
  const isOpen=()=>location.hash==='#passport';
  const today=()=>{
    const now=new Date();
    return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
  };
  const validDay=date=>typeof date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10)===date;
  let visits=[], counts=new Map(), raw=null, blocked=false, origin='#';
  function load(){
    try {
      raw=localStorage.getItem(key);
      const rows=raw===null?[]:JSON.parse(raw);
      if(!Array.isArray(rows) || !rows.every(v=>v && typeof v.venue==='string' &&
        typeof v.name==='string' && typeof v.city==='string' && validDay(v.day) &&
        Array.isArray(v.chefs) && v.chefs.every(c=>typeof c==='string') &&
        Number.isInteger(v.rating) && v.rating>=0 && v.rating<=5 && typeof v.notes==='string')) throw new Error();
      visits=rows;
      blocked=false;
    }catch{blocked=true}
    sync();
  }
  function label(id){
    const n=counts.get(id)||0;
    return n ? '✓ Visited · '+n : 'Log visit';
  }
  function sync(){
    counts=new Map();
    for(const v of visits) counts.set(v.venue,(counts.get(v.venue)||0)+1);
    for(const b of document.querySelectorAll('.log-visit[data-log-visit]')){
      b.textContent=label(b.dataset.logVisit);
      b.classList.toggle('visited',counts.has(b.dataset.logVisit));
    }
    if(isOpen() && !hub.hidden) draw();
  }
  function button(v){
    if(!people.has(v.id)) return '';
    return `<button class="log-visit${counts.has(v.id)?' visited':''}" data-log-visit="${esc(v.id)}"
      aria-label="Log a visit to ${esc(v.name)}">${label(v.id)}</button>`;
  }
  const chefNames=v=>v.chefs.map(id=>chefs.get(id)?.name).filter(Boolean);
  function list(){
    const q=searchKey($('visitSearch').value.trim());
    const rows=visits.map((v,i)=>({v,i})).filter(({v})=>
      searchKey([v.name,v.city,...chefNames(v),v.notes].join(' ')).includes(q));
    rows.sort((a,b)=>($('visitSort').value==='rating'?b.v.rating-a.v.rating:0) ||
      b.v.day.localeCompare(a.v.day) || b.i-a.i);
    $('visitList').innerHTML=rows.map(({v,i})=>`<article class="visit-card">
      <div class="visit-top"><span>${esc(v.city)}</span><time datetime="${v.day}">${dateLabel(v.day)}</time></div>
      <h2>${esc(v.name)}</h2>
      <div class="visit-chefs">${esc(chefNames(v).join(' · '))}</div>
      ${v.rating?`<div class="visit-stars" aria-label="${v.rating} out of 5 stars">${'★'.repeat(v.rating)}<span>${'★'.repeat(5-v.rating)}</span></div>`:''}
      ${v.notes?`<p>${esc(v.notes)}</p>`:''}
      <div class="visit-footer"><button data-edit-visit="${i}">Edit visit</button>
        ${people.has(v.venue)?`<button data-log-visit="${esc(v.venue)}" class="repeat-visit">Log another visit</button>`:''}
      </div></article>`).join('') || `<div class="passport-empty">${visits.length?'No matching visits. Try another restaurant, city, chef or note.':
        'Your first stamp starts with a meal. Choose Log visit here or on a restaurant listing.'}</div>`;
  }
  function draw(){
    hub.innerHTML=`<a class="profile-back" href="${esc(origin)}">← Back to browsing</a>
      <section class="passport-cover">
        <div><div class="passport-kicker">Chef Hub · Personal journal</div><h1>My Dining Passport</h1></div>
        <button id="newVisit">+ Log visit</button>
        <div class="passport-totals">${[[visits.length,'Visits'],[counts.size,'Restaurants'],
          [new Set(visits.flatMap(v=>v.chefs)).size,'Chefs'],[new Set(visits.map(v=>v.city)).size,'Cities']]
          .map(([n,t])=>`<div><strong>${n}</strong>${t}</div>`).join('')}</div>
      </section>
      <p class="passport-help">Chef totals use restaurant affiliations when you log a visit. Your visits, ratings and notes stay in this browser and out of shared trips.</p>
      ${blocked?'<p role="alert">Your passport could not be read. Check browser storage before logging a visit.</p>':''}
      <div class="visit-tools" ${visits.length?'':'hidden'}>
        <input type="search" id="visitSearch" aria-label="Search visits" placeholder="Restaurant, chef, city or note">
        <select id="visitSort" aria-label="Sort visits"><option value="recent">Most recent</option><option value="rating">Highest rated</option></select>
      </div><div id="visitList"></div>`;
    $('visitSearch').oninput=list;
    $('visitSort').onchange=list;
    list();
  }
  function editor(id,index){
    const old=visits[index], snapshot=raw;
    const v=venues.get(id);
    const title=old?'Edit visit':'Log a visit';
    dialog.innerHTML=`<form>
      <div class="passport-kicker">My Dining Passport</div>
      <h2 id="visitHeading">${title}</h2>
      ${v||old?`<strong>${esc(old?.name??v.name)} · ${esc(old?.city??cityLabel(v))}</strong>`:
        `<label>Restaurant<select id="visitPlace" required><option value="">Choose a restaurant</option>
        ${restaurants.map(r=>`<option value="${esc(r.id)}">${esc(r.name)} · ${esc(cityLabel(r))}</option>`).join('')}</select></label>`}
      <label>Visit date<input id="visitDate" type="date" required min="0001-01-01" max="${today()}" value="${old?.day||today()}"></label>
      <fieldset><legend>Rating (optional)</legend>
        ${[1,2,3,4,5].map(n=>`<label><input type="radio" name="rating" value="${n}" aria-label="${n} stars" ${old?.rating===n?'checked':''}><span aria-hidden="true">★</span></label>`).join('')}
        <button type="button" id="unrate">Clear</button>
      </fieldset>
      <label>Notes (optional)<textarea id="visitNotes" rows="3" maxlength="2000" placeholder="What would you order again?">${esc(old?.notes)}</textarea></label>
      <small>Saved only in this browser. Clearing site data removes your visits.</small>
      <div role="alert" id="visitError"></div>
      <div class="visit-actions">${old?'<button type="button" id="removeVisit">Delete</button>':''}
        <button type="button" id="cancelVisit">Cancel</button><button type="submit">Save visit</button></div>
      </form>`;
    const form=dialog.querySelector('form');
    const paint=()=>form.querySelectorAll('[name=rating]').forEach(r=>r.nextElementSibling.classList.toggle('gold',Number(r.value)<=Number(form.elements.rating.value)));
    form.onchange=paint;
    $('unrate').onclick=()=>{for(const r of form.querySelectorAll('[name=rating]')) r.checked=false;paint()};
    paint();
    $('cancelVisit').onclick=()=>dialog.close();
    function save(rows){
      try{
        if(blocked) throw new Error();
        if(localStorage.getItem(key)!==snapshot){
          $('visitError').textContent='Your passport changed in another tab. Cancel and reopen this visit.';
          load();
          return;
        }
        const next=JSON.stringify(rows);
        localStorage.setItem(key,next);
        raw=next;
      }catch{
        $('visitError').textContent='Visit not saved. Check browser storage and available space.';
        return;
      }
      visits=rows;
      dialog.close();
      sync();
    }
    if(old) $('removeVisit').onclick=()=>{
      if(confirm('Delete this visit to '+old.name+' and its notes?')) save(visits.filter((_,i)=>i!==index));
    };
    form.onsubmit=e=>{
      e.preventDefault();
      const day=$('visitDate').value;
      if(!validDay(day)||day>today()) return;
      const place=v||venues.get($('visitPlace')?.value);
      const record=old||{venue:place.id,name:place.name,city:cityLabel(place),chefs:people.get(place.id)};
      const entry={...record,day,rating:Number(form.elements.rating.value),notes:$('visitNotes').value.trim()};
      save(old?visits.map((item,i)=>i===index?entry:item):[...visits,entry]);
    };
    dialog.showModal();
  }
  function route(){
    if(dialog.open) dialog.close();
    hub.hidden=!isOpen();
    document.body.classList.toggle('on-passport',isOpen());
    if(hub.hidden){hub.replaceChildren();return false}
    $('directory').hidden=$('profile').hidden=$('eventsHub').hidden=true;
    document.body.classList.remove('on-profile','on-events','on-map');
    document.title='My Dining Passport — Chef Hub';
    draw();
    return true;
  }
  document.addEventListener('click',e=>{
    if(e.target.closest('.passport-nav')&&!isOpen()) origin=location.hash||'#';
    const btn=e.target.closest('[data-log-visit],[data-edit-visit],#newVisit');
    if(btn) editor(btn.dataset.logVisit,Number(btn.dataset.editVisit));
  });
  window.addEventListener('storage',e=>{if(e.key===key || e.key===null) load()});
  load();
  return {button,route,isOpen};
})();
