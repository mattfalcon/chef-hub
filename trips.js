// Only catalog keys cross the sharing boundary. Names and planned visits stay local.
const trips = (() => {
  const storageKey = 'chefHubTrips.v1';
  const hub = $('tripsHub'), dialog = $('tripDialog');
  const isOpen = () => location.hash==='#trips' || location.hash.startsWith('#trips?');
  const restaurants = new Map();
  for (const row of d.affiliations) {
    if (row.status!=='listed') continue;
    if (!restaurants.has(row.venue_id)) restaurants.set(row.venue_id,[]);
    restaurants.get(row.venue_id).push({c:chefs.get(row.chef_id),x:row});
  }
  const catalog = new Map();
  for (const [id,rows] of restaurants) {
    const v = venues.get(id);
    catalog.set('v-'+id, {v,title:v.name,place:cityLabel(v),people:rows.map(r=>r.c.name)});
  }
  for (const e of d.events) catalog.set('e-'+e.id,
    {e,title:e.title,place:e.destination,people:e.chef_ids.map(id=>chefs.get(id).name)});

  const validKey = key => typeof key==='string' && /^[ve]-[a-z0-9-]+$/.test(key);
  let plans = [], current = 0, temporary = false, shared, mapOnly = false, origin = '#';
  function readPlans(raw){
    const state = JSON.parse(raw);
    plans=[];
    current=0;
    if (state) {
      if (!Array.isArray(state.plans) || !state.plans.every(p=>
        typeof p.name==='string' && Array.isArray(p.stops) && p.stops.every(s=>
          validKey(s.key) && (!s.day || /^\d{4}-\d{2}-\d{2}$/.test(s.day))))) throw Error();
      plans = state.plans;
      if (Number.isInteger(state.current) && plans[state.current]) current=state.current;
    }
  }
  try {readPlans(localStorage.getItem(storageKey))} catch {temporary=true}
  // An imported copy in a second tab should survive the next edit here.
  window.addEventListener('storage',ev=>{
    if(temporary || (ev.key!==storageKey && ev.key!==null)) return;
    const before={plans,current};
    try {readPlans(localStorage.getItem(storageKey))}
    catch {plans=before.plans;current=before.current;return}
    if(dialog.open) dialog.close();
    sync();
    if(isOpen()) draw();
    if(mapOnly && mapRoute()) render();
    notice('Trips updated in another tab');
  });
  const selected = () => plans[current];
  const contains = (plan,key) => plan?.stops.some(s=>s.key===key);
  const label = key => contains(selected(),key) ? '✓ In trip' : '+ Add to trip';
  const addButton = key => `<button class="trip-add" data-trip-add="${esc(key)}"
    aria-haspopup="dialog" aria-label="${label(key)} · ${esc(catalog.get(key).title)}">${label(key)}</button>`;
  const warning = () => temporary ? '<p class="trip-warning">Browser storage unavailable. Changes will last only while this page stays open.</p>' : '';
  function sync(){
    $('tripCount').hidden=!selected()?.stops.length;
    $('tripCount').textContent=selected()?.stops.length || '';
    for (const b of document.querySelectorAll('[data-trip-add]')) {
      const key=b.dataset.tripAdd;
      b.textContent=label(key);
      b.setAttribute('aria-label',label(key)+' · '+catalog.get(key).title);
    }
  }
  function commit(){
    if (!temporary) {
      try {localStorage.setItem(storageKey,JSON.stringify({plans,current}))}
      catch {temporary=true}
    }
    sync();
    if (isOpen()) draw();
  }
  let timer;
  function notice(text){
    clearTimeout(timer);
    $('tripNotice').textContent=text;
    timer=setTimeout(()=>$('tripNotice').textContent='',3500);
  }
  function options(){
    return plans.map((p,i)=>`<option value="${i}" ${i===current?'selected':''}>${esc(p.name)}</option>`).join('');
  }
  function modal(title,body,action,submit){
    dialog.innerHTML=`<form><h2 id="tripPrompt">${title}</h2>${body}
      <div class="trip-actions"><button type="button" data-cancel>Cancel</button>
      <button class="trip-primary" type="submit">${action}</button></div></form>`;
    dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();
    dialog.querySelector('form').onsubmit=ev=>{ev.preventDefault();submit()};
    dialog.showModal();
  }
  function edit(mode,key){
    const item=catalog.get(key);
    const choose=!!item && plans.length>0;
    const title=item?'Add to trip':mode==='rename'?'Rename trip':mode==='copy'?'Save a copy':'New trip';
    modal(title,`${item?`<p>${esc(item.title)} · ${esc(item.place)}</p>`:''}
      ${choose?`<label>Trip<select id="tripPicker">${options()}<option value="new">+ New trip</option></select></label>`:''}
      <label id="tripNameLabel">Trip name<input id="tripName" maxlength="64" autocomplete="off"
        placeholder="A weekend in New Orleans" value="${mode==='rename'?esc(selected().name):''}"></label>
      <p id="tripError" role="alert"></p>${warning()}`,item?'Save stop':'Save trip',()=>{
      const name=$('tripName').value.trim();
      const create=!choose || $('tripPicker').value==='new';
      if (create) {
        if (!name || plans.some((p,i)=>!(mode==='rename' && i===current) && p.name.toLowerCase()===name.toLowerCase())) {
          $('tripError').textContent=name?'Choose a different trip name.':'Enter a name for this trip.';
          $('tripName').focus();
          return;
        }
        if (mode==='rename') selected().name=name;
        else current=plans.push({name,stops:mode==='copy'?shared.stops.map(s=>({...s})):[]})-1;
      } else current=Number($('tripPicker').value);
      const alreadySaved=item && contains(selected(),key);
      if (item && !alreadySaved) selected().stops.push({key});
      dialog.close();
      commit();
      if (mode==='copy' || alreadySaved) {
        if (alreadySaved) origin=location.hash || '#';
        location.hash='trips';
      } else if (mapOnly && !isOpen()) render();
      notice(temporary?'Saved for this session only.':'Saved to '+selected().name);
    });
    if (choose) {
      const pick=$('tripPicker');
      pick.onchange=()=>{
        const create=pick.value==='new';
        $('tripNameLabel').hidden=!create;
        $('tripError').textContent='';
        dialog.querySelector('[type=submit]').textContent=!create && contains(plans[pick.value],key)?'View trip':'Save stop';
        if(create) $('tripName').focus();
      };
      pick.onchange();
      pick.focus();
    } else $('tripName').focus();
  }

  // Scheduled appearances keep their published date. Only restaurants accept a personal date.
  const dateOf = s => {
    const row=catalog.get(s.key);
    return row?.v ? s.day || '' : row?.e.date.length===10 ? row.e.date : '';
  };
  const timeOf = s => catalog.get(s.key)?.e?.start_time || '24:00';
  const order = plan => [...plan.stops].sort((a,b)=>
    (dateOf(a)||'9999').localeCompare(dateOf(b)||'9999') || timeOf(a).localeCompare(timeOf(b)));
  const expired = e => !!e.date && e.date<calendarDate(new Date(),e.timezone).slice(0,e.date.length);
  const available = s => {
    const row=catalog.get(s.key);
    return row && (!row.e || !expired(row.e));
  };
  function card(s,i){
    const row=catalog.get(s.key);
    const controls=shared?'':`<button data-remove-stop="${s.key}" aria-label="Remove ${esc(row?.title||'unavailable stop')}">Remove</button>`;
    if (!row) return `<article class="trip-stop"><h3>Listing no longer available</h3>${controls}</article>`;
    const {e,v}=row;
    const kind=v?'Restaurant':expired(e)?'Past event':e.kind;
    return `<article class="trip-stop">
      <div class="stop-index">${String(i+1).padStart(2,'0')}</div>
      <div class="stop-body"><div class="stop-tag">${esc(kind)} · ${esc(row.place)}</div>
      <h3>${esc(row.title)}</h3>${v?dining.info(v):''}<p>${esc(row.people.join(' · '))}</p>
      <p class="stop-location">${esc(v?v.location?.address||row.place:e.location)}</p>
      ${e && e.date.length!==10?`<p>${dateLabel(e.date)} · Check dates with the host.</p>`:''}
      <div class="trip-actions">${v?reserveLink(v,true)+link(v.source,'Venue source')+mapLink(v)+(shared?'':passport.button(v)):link(e.source,'Organizer details')}</div></div>
      <div class="stop-controls">${v && !shared?`<label>Visit date<input type="date" data-visit="${s.key}" value="${esc(s.day||'')}"></label>`:''}${controls}</div>
    </article>`;
  }
  function draw(){
    const plan=shared||selected(), stops=plan?order(plan):[];
    const places=[...new Set(stops.map(s=>catalog.get(s.key)?.place).filter(Boolean))];
    const venueCount=stops.filter(s=>catalog.get(s.key)?.v).length;
    const dated=stops.filter(s=>available(s) && dateOf(s));
    let previous;
    const list=stops.map((s,i)=>{
      const date=dateOf(s);
      const section=previous===date?'':`<h3 class="trip-day">${date?dateLabel(date):'Dates to decide'}</h3>`;
      previous=date;
      return section+card(s,i);
    }).join('');
    hub.innerHTML=`<a class="profile-back" href="${esc(shared?'#trips':origin)}">← ${shared?'My Trips':'Back to browsing'}</a>
      <div class="trip-top"><h1>${shared?'Shared trip':'My Trips'}</h1>
      ${shared?'':`<div class="trip-actions">${plans.length?`<select id="tripSelect" aria-label="Choose trip">${options()}</select>`:''}
      <button id="newTrip" class="trip-primary">+ New trip</button></div>`}</div>
      ${warning()}
      ${!plan?`<section class="trip-empty"><div class="stop-tag">Plan your next meal</div><h2>Where are you headed?</h2>
        <p>Create a trip, then choose <b>+ Add to trip</b> on a restaurant or event. Pick dining dates and bring the plan along on your phone.</p></section>`:
      `<section class="trip-banner">
        <div class="stop-tag">${stops.length} stop${stops.length===1?'':'s'}${places.length?' · '+esc(places.join(' / ')):''}</div>
        <h2>${esc(plan.name)}</h2>
        <div class="trip-actions">${shared?(stops.length?'<button id="copyTrip">Save a copy</button>':''):
        `${venueCount?'<button id="tripMap">Map restaurants</button>':''}
         ${stops.some(available)?'<button id="shareTrip">Share trip</button>':''}`}
         ${dated.length?'<button id="exportTrip">Calendar file ↓</button>':''}
         ${shared?'':'<button id="renameTrip">Rename</button><button id="deleteTrip">Delete</button>'}</div></section>
      ${list || `<div class="trip-empty"><h2>${shared?'These listings are unavailable.':'Pick your first stop'}</h2>
        <p>${shared?'Ask the sender for an updated trip.':'Browse restaurants or upcoming events and choose + Add to trip.'}</p></div>`}`}
      ${shared?'':`<div class="trip-actions trip-browse"><button id="tripVenues">Browse restaurants →</button><a href="#events">Find events →</a></div>`}
      <p class="trip-foot">${shared?'Shared listings are read-only until you save a copy.':'Trips stay in this browser. Sharing leaves out your trip name and personal dates.'}
      ${dated.length?'Calendar files include dated stops only. Restaurant dates are all-day reminders.':''} Choose your date and party size on the booking site. Saving a stop does not make a reservation.</p>`;
  }

  function share(){
    const keys=selected().stops.filter(available).map(s=>s.key);
    const hash='#trips?stops='+keys.join(',');
    // Never copy a local file path or a previous page's query string.
    const local=location.protocol==='file:';
    const url=local?hash:location.origin+location.pathname+hash;
    modal('Share trip',`<p>${keys.length} public listings. Your trip name, visit dates, favorites and expired listings stay out of this link.</p>
      ${local?'<p>Open the preview on this device. Copyable web links are available on the hosted site.</p>':
        `<label>Trip link<input id="shareURL" readonly value="${esc(url)}"></label>`}
      <a href="${esc(url)}" target="_blank" rel="noopener">Preview shared trip ↗</a>
      <p id="shareMessage" role="status"></p>`,local?'Done':'Copy link',async()=>{
      if(local) return dialog.close();
      try {
        await navigator.clipboard.writeText(url);
        dialog.close();
        notice('Trip link copied');
      } catch {
        $('shareURL').select();
        $('shareMessage').textContent='Copy the selected link to share it.';
      }
    });
  }

  // Fold iCalendar lines on UTF-8 boundaries, including the continuation space.
  function fold(line){
    const bytes=new TextEncoder();
    let width=0, result='';
    for (const ch of line) {
      const size=bytes.encode(ch).length;
      if (width+size>75) {result+='\r\n ';width=1}
      result+=ch;
      width+=size;
    }
    return result;
  }
  function downloadCalendar(plan){
    const quote = s => s.replaceAll('\\','\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[,;]/g,'\\$&');
    const now=new Date().toISOString().slice(0,19).replace(/[-:]/g,'')+'Z';
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Chef Hub//My Trips//EN','CALSCALE:GREGORIAN'];
    for(const s of order(plan).filter(s=>available(s) && dateOf(s))) {
      const {title,v,e,place}=catalog.get(s.key);
      const day=dateOf(s).replaceAll('-','');
      const where=v?v.location?.address||place:e.location.split(' · ')[0];
      const details=v?'Planned visit only. Confirm availability with the restaurant.':e.location;
      const url=(v||e).source;
      lines.push('BEGIN:VEVENT','UID:'+s.key+'-'+day+'@mattfalcon.github.io','DTSTAMP:'+now,
        e?.start_utc?'DTSTART:'+e.start_utc:'DTSTART;VALUE=DATE:'+day,
        'SUMMARY:'+quote(title),'LOCATION:'+quote(where),'DESCRIPTION:'+quote(details+'\n'+url),
        'URL:'+url,'END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    const blob=new Blob([lines.map(fold).join('\r\n')+'\r\n'],{type:'text/calendar;charset=utf-8'});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download='chef-hub-trip.ics';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }

  function route(){
    if (dialog.open) dialog.close();
    const open=isOpen();
    hub.hidden=!open;
    document.body.classList.toggle('on-trips',open);
    if (!open) {
      hub.replaceChildren();
      shared=null;
      return false;
    }
    $('directory').hidden=$('profile').hidden=$('eventsHub').hidden=true;
    document.body.classList.remove('on-profile','on-events','on-map');
    document.title='My Trips — Chef Hub';
    shared=null;
    if(location.hash.startsWith('#trips?')){
      const ids=new URLSearchParams(location.hash.slice(7)).get('stops') || '';
      const keys=[...new Set(ids.split(',').filter(key=>validKey(key) && catalog.has(key)))];
      shared={name:'Dining itinerary',stops:keys.map(key=>({key}))};
    }
    draw();
    return true;
  }
  function mapFilter(mapping){
    if (!mapping || !selected()?.stops.some(s=>catalog.get(s.key)?.v)) mapOnly=false;
    $('tripMapBar').hidden=!mapOnly;
    $('directory').classList.toggle('trip-map',mapOnly);
    if (!mapOnly) return null;
    $('tripMapBar').querySelector('strong').textContent=selected().name+' · Restaurants only';
    const rows=new Map();
    for (const s of selected().stops) {
      const v=catalog.get(s.key)?.v;
      if (v) rows.set(v.id,restaurants.get(v.id));
    }
    return rows;
  }
  function mapChanged(mapping){
    if (!mapping) return false;
    if (mapOnly && location.hash.startsWith('#map/') && !contains(selected(),'v-'+location.hash.slice(5))) mapOnly=false;
    return mapOnly || !$('tripMapBar').hidden || !document.body.classList.contains('on-map');
  }
  $('fullMap').onclick=()=>{mapOnly=false;$('clear').click()};
  hub.onchange=ev=>{
    const target=ev.target;
    if(target.id==='tripSelect') {
      current=Number(target.value);
      commit();
      $('tripSelect').focus({preventScroll:true});
    } else if(target.dataset.visit && target.validity.valid){
      const key=target.dataset.visit;
      selected().stops.find(s=>s.key===key).day=target.value;
      commit();
      hub.querySelector('[data-visit="'+key+'"]').focus();
    }
  };
  hub.onclick=ev=>{
    const b=ev.target.closest('button');
    if (!b) return;
    switch(b.id){
      case 'newTrip': edit('new'); break;
      case 'renameTrip': edit('rename'); break;
      case 'copyTrip': edit('copy'); break;
      case 'deleteTrip':
        modal('Delete trip?',`<p>Remove “${esc(selected().name)}” and its stops from this browser? Your chef favorites will stay saved.</p>`,'Delete trip',()=>{
          plans.splice(current,1);
          current=0;
          dialog.close();
          commit();
          $('newTrip').focus();
        });
        break;
      case 'shareTrip': share(); break;
      case 'exportTrip': downloadCalendar(shared||selected()); break;
      case 'tripMap': mapOnly=true;location.hash='map';break;
      case 'tripVenues':
        mapOnly=false;
        $('clear').click();
        switchView('venues');
        location.hash='';
        break;
      default:
        if (b.dataset.removeStop) {
          selected().stops=selected().stops.filter(s=>s.key!==b.dataset.removeStop);
          commit();
          notice('Stop removed');
        }
    }
  };
  document.addEventListener('click',ev=>{
    if(ev.target.closest('.trip-nav') && !isOpen()) origin=location.hash || '#';
    const button=ev.target.closest('[data-trip-add]');
    if (button) edit('add',button.dataset.tripAdd);
  });
  sync();
  return {isOpen,route,mapFilter,mapChanged,
    venue:v=>addButton('v-'+v.id),event:e=>addButton('e-'+e.id)};
})();
