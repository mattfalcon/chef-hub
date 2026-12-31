// Event filters are separate from restaurant filters. Keep the current trip in the URL.
const eventCalendar = (() => {
  const fields = {q:$('eventSearch'),place:$('eventPlace'),type:$('eventKind'),
    from:$('eventFrom'),to:$('eventTo')};
  const savedOnly = () => $('savedEvents').getAttribute('aria-pressed') === 'true';
  const isOpen = () => location.hash === '#events' || location.hash.startsWith('#events?');
  const monthLabel = month => new Date(month+'-01T12:00:00').toLocaleDateString('en-US',
    {month:'long',year:'numeric'});
  const eventNames = event => event.chef_ids.flatMap(id=>[chefs.get(id).name,chefAliases[id] || '']);
  let month = '', months = [], flexible = false, previous;

  function saveFilters() {
    const params = new URLSearchParams();
    for (const [key, field] of Object.entries(fields)) {
      if (field.value) params.set(key,field.value);
    }
    if (savedOnly()) params.set('saved','1');
    if (flexible) params.set('flex','1');
    if (month && !flexible) params.set('month',month);
    history.replaceState(null,'','#events'+(params.toString()?'?'+params:''));
  }

  function open() {
    const params = new URLSearchParams(location.hash.split('?')[1]);
    const live=liveEvents();
    for (const [field,key] of [[fields.place,'destination'],[fields.type,'kind']]) {
      field.options.length = 1;
      const cities=field===fields.place ? guides.calendarCities(live) : [];
      const options = [...new Set([...live.map(e=>e[key]),...cities])].sort();
      for (const option of options) field.add(new Option(option,option));
    }
    for (const [key, field] of Object.entries(fields)) {
      field.value = params.get(key) || '';
      if (field.selectedIndex === -1) field.selectedIndex = 0;
    }
    $('savedEvents').setAttribute('aria-pressed',params.get('saved')==='1');
    month = params.get('month') || '';
    flexible = params.get('flex')==='1';
    expandFilters(false);
    refresh();
  }

  function drawMonth(dated) {
    const counts = new Map();
    for (const event of dated) counts.set(event.date, (counts.get(event.date)||0)+1);
    months = [...new Set(dated.map(e=>e.date.slice(0,7)))];
    if (!months.includes(month)) {
      const lower = fields.from.value.slice(0,7);
      month = months.find(value=>value>=lower) || months.at(-1) || '';
    }
    const panel = document.querySelector('.month-panel');
    panel.hidden = !month;
    if (!month) return;
    $('monthPrev').disabled = month===months[0];
    $('monthNext').disabled = month===months.at(-1);
    $('monthName').textContent = monthLabel(month);
    const [year,m] = month.split('-').map(Number);
    const first = new Date(year,m-1,1).getDay();
    const total = new Date(year,m,0).getDate();
    const days = ['Su','Mo','Tu','We','Th','Fr','Sa'].map(s=>`<b aria-hidden="true">${s}</b>`);
    for(let i=1;i<=total;i++){
      const date = month+'-'+String(i).padStart(2,'0');
      const count = counts.get(date);
      const selected = !flexible && (fields.from.value || fields.to.value) &&
        (!fields.from.value || date>=fields.from.value) && (!fields.to.value || date<=fields.to.value);
      days.push(count
        ? `<button data-day="${date}" aria-pressed="${!!selected}" aria-label="${dateLabel(date)}, ${count} event${count===1?'':'s'}">${i}</button>`
        : `<span>${i}</span>`);
    }
    $('monthDays').innerHTML = days.join('');
    $('monthDays').children[7].style.gridColumnStart = first+1;
  }

  function entry(e) {
    const date = e.date.length===10 ? new Date(e.date+'T12:00:00') : null;
    const stamp = date ? `<time datetime="${e.date}">
      ${date.toLocaleDateString('en-US',{month:'short'})}
      <strong>${date.getDate()}</strong>${date.toLocaleDateString('en-US',{weekday:'short'})}</time>`
      : `<span class="flex-date">${dateLabel(e.date)}</span>`;
    const participants = e.chef_ids.map(id=>`<a href="#chef/${esc(id)}">${saved.has(id)?'♥ ':''}${esc(chefs.get(id).name)}</a>`);
    const tags = e.access.split(' · ').filter(Boolean);
    const clean = text => text.split(' · ').filter(part=>!tags.includes(part)).join(' · ');
    const details = /sold|waitlist|fully booked/i.test(e.access) ? 'Organizer details' : date ? 'Event details' : 'Check dates';
    return `<article class="event-entry">
      ${stamp}
      <div><div class="event-kind">${esc(e.kind)}</div>
        <h3>${esc(clean(e.title))}</h3>
        <p class="event-location">${esc(clean(e.location))}</p>
        ${e.access?`<p class="event-access">${esc(e.access)}</p>`:''}
        <div class="event-chefs">${participants.join(' · ')}</div>
        <div class="trip-actions">${link(e.source,details)} ${trips.event(e)}</div>
      </div></article>`;
  }

  function refresh() {
    const q = searchKey(fields.q.value.trim());
    const matches = liveEvents().filter(e=>
      (!fields.place.value || guides.covers(fields.place.value,e.destination)) &&
      (!fields.type.value || e.kind===fields.type.value) &&
      (!savedOnly() || e.chef_ids.some(id=>saved.has(id))) &&
      searchKey([e.title,e.location,e.destination,e.kind,...eventNames(e)].join(' ')).includes(q));
    const exact = matches.filter(e=>e.date.length===10);
    const loose = matches.filter(e=>e.date.length!==10);
    const start = fields.from.value, end = fields.to.value;
    const invalid = !flexible && start && end && start>end;
    const dated = exact.filter(e=>(!start || e.date>=start) && (!end || e.date<=end));
    const shown = flexible ? loose : dated;
    drawMonth(exact);
    const active = [fields.place,fields.type,fields.from,fields.to].filter(field=>field.value);
    $('moreEvents').textContent = active.length ? 'Filters ('+active.length+')' : 'Filters';
    $('eventsHub').classList.toggle('no-calendar',flexible || !exact.length);
    for(const [id,pressed,count] of [['fixedEvents',!flexible,dated.length],['flexEvents',flexible,loose.length]]) {
      $(id).setAttribute('aria-pressed',pressed);
      $(id).querySelector('span').textContent=count;
    }
    $('savedEvents').querySelector('span').textContent=savedOnly()?'♥':'♡';
    const range = start && start===end ? ' on '+dateLabel(start) :
      (start?' from '+dateLabel(start):'')+(end?' through '+dateLabel(end):'');
    $('eventChoices').textContent = [fields.place.value,fields.type.value,
      !flexible && !invalid && range.trim()].filter(Boolean).join(' · ');
    $('eventSummary').textContent = invalid ? 'Choose an end date on or after the start date.' :
      flexible ? 'Recurring and limited-run events. Check with the organizer for specific dates.' :
      shown.length+' scheduled event'+(shown.length===1?'':'s')+range;
    let last = '';
    $('agenda').innerHTML = shown.map(e=>{
      const key = flexible ? '' : e.date.slice(0,7);
      const group = key===last?'':`<h2 class="agenda-month">${monthLabel(key)}</h2>`;
      last=key;
      return group + entry(e);
    }).join('');
    if (!shown.length && !invalid) {
      const alternative = flexible ? dated.length : loose.length;
      const message = savedOnly() && !saved.size ? 'Save a chef on their profile to see their appearances here.' :
        'No matching events. Try another destination or reset the filters.';
      $('agenda').innerHTML = `<div class="agenda-empty"><p>${message}</p>${alternative?
        `<button id="altDates">See ${flexible?'scheduled events':'flexible dates'} (${alternative})</button>`:''}</div>`;
    }
  }

  function change(focusDay) {
    refresh();
    saveFilters();
    if (focusDay) {
      $('monthDays').querySelector('[data-day="'+focusDay+'"]')?.focus({preventScroll:true});
      if (matchMedia('(max-width: 760px)').matches) $('eventSummary').scrollIntoView({block:'start'});
    }
  }
  function setDates(from='',to='') {
    fields.from.value=from;
    fields.to.value=to;
    flexible=false;
    month=from.slice(0,7);
    change(from===to ? from : '');
  }
  function expandFilters(open) {
    $('eventsHub').classList.toggle('more-filters', open);
    $('moreEvents').setAttribute('aria-expanded',open);
  }
  $('moreEvents').onclick=()=>expandFilters($('moreEvents').getAttribute('aria-expanded')!=='true');
  for (const field of Object.values(fields)) field.addEventListener('input',()=>{
    if (field.type==='date') flexible=false;
    month=(fields.from.value || fields.to.value).slice(0,7);
    change();
  });
  $('savedEvents').onclick=()=>{
    $('savedEvents').setAttribute('aria-pressed',!savedOnly());
    month='';
    change();
  };
  $('resetEvents').onclick=()=>{
    for(const field of Object.values(fields)) field.value='';
    $('savedEvents').setAttribute('aria-pressed','false');
    setDates();
  };
  $('fixedEvents').onclick=()=>{flexible=false;change()};
  $('flexEvents').onclick=()=>{
    fields.from.value=fields.to.value='';
    flexible=true;
    change();
  };
  $('allDates').onclick=()=>setDates();
  $('monthDays').onclick=e=>{
    const day=e.target.dataset.day;
    if(day) setDates(day,day);
  };
  for(const [id,offset] of [['monthPrev',-1],['monthNext',1]]) $(id).onclick=()=>{
    const next=months[months.indexOf(month)+offset];
    const [year,m]=next.split('-').map(Number);
    setDates(next+'-01',next+'-'+new Date(year,m,0).getDate());
  };
  $('agenda').addEventListener('click',e=>{
    if(e.target.id==='altDates') $(flexible?'fixedEvents':'flexEvents').click();
    const a=e.target.closest('a[href^="#chef/"]');
    if(a) previous={id:a.hash.slice(6),url:location.hash,y:scrollY,
      index:[...$('agenda').querySelectorAll('.event-chefs a')].indexOf(a)};
  });
  $('eventsView').onclick=()=>{location.hash='events'};
  document.addEventListener('click', e=>{
    if(e.target.closest('a[href^="#events"]:not(.profile-back),#eventsView')){
      const origin=location.hash || '#';
      previous=null;
      $('eventBack').href=origin;
      $('eventBack').textContent=origin.startsWith('#guide/')?'← Back to city guide':origin==='#trips'?'← Back to My Trips':origin.startsWith('#chef/')?'← Back to profile':origin.startsWith('#map')?'← Back to the map':'← Back to the directory';
    } else if(e.target.closest('#directory a[href^="#chef/"],#guideHub a[href^="#chef/"]')) previous=null;
  },true);
  function restore(){
    if(previous?.url===location.hash){
      const link=$('agenda').querySelectorAll('.event-chefs a')[previous.index];
      if(link?.hash==='#chef/'+previous.id) link.focus({preventScroll:true});
      window.scrollTo(0,previous.y);
    }else window.scrollTo(0,0);
  }
  return {open,isOpen,refresh,restore,returnRoute:id=>previous?.id===id?previous.url:null};
})();
