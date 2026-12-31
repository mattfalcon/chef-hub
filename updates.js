// Only reviewed headlines and appearances are bundled. Event dates are local to the venue.
const zones = new Map();
const calendarDate = (value, zone) => {
  if (!zones.has(zone)) zones.set(zone, new Intl.DateTimeFormat('en-CA', {
    timeZone:zone, year:'numeric', month:'2-digit', day:'2-digit'
  }));
  const parts = zones.get(zone).formatToParts(value);
  return ['year','month','day'].map(k => parts.find(p => p.type === k).value).join('-');
};
const liveEvents = (now = new Date()) => d.events.filter(e =>
  !e.date || e.date >= calendarDate(now,e.timezone).slice(0,e.date.length));
function dateLabel(date) {
  if (!date) return 'Recurring';
  if (date.length === 7) return 'Through ' + new Date(date+'-01T12:00:00')
    .toLocaleDateString('en-US',{month:'short',year:'numeric'});
  return new Date(date+'T12:00:00').toLocaleDateString('en-US',
    {month:'short',day:'numeric',year:'numeric'});
}
function appearances(events, profile=false) {
  return events.map(e => {
    const people = e.chef_ids.map(id => `<a href="#chef/${esc(id)}">${esc(chefs.get(id).name)}</a>`);
    return `<li><b>${dateLabel(e.date)}</b><div><strong>${esc(e.title)}</strong>
      <div>${esc(e.location)}</div>${profile?'':`<small>${people.join(' · ')}</small>`}</div>
      ${link(e.source,e.date.length === 10?'Event details':'Check dates')}${profile?trips.event(e):''}</li>`;
  }).join('');
}
// With no listed kitchen, point diners to an organizer instead of inventing a map location.
function cardEvent(id, events, query, chefMatch) {
  const appearances = events.filter(event => event.chef_ids.includes(id));
  // A pop-up name can also match the chef's bio. Prefer the actual event in that case.
  const direct = appearances.filter(event => searchKey(event.title+' '+event.location).includes(query));
  const matches = direct.length || !chefMatch ? direct : appearances;
  const event = matches.find(e => e.date.length===10) || matches[0];
  if (!event) return '';
  return `<div class="chef-event">
    <span class="event-label">Event · ${dateLabel(event.date)}</span>
    <strong>${esc(event.title)}</strong>
    <div class="meta">${esc(event.location)}</div>
    <div class="event-links">${link(event.source,event.date.length === 10 ? 'Event details' : 'Check dates')}
      <a class="source" href="${calendarLink(id,event.date.length!==10)}">Upcoming appearances →</a>${trips.event(event)}
    </div>
  </div>`;
}
function calendarLink(id, flexible) {
  return '#events?q='+encodeURIComponent(chefs.get(id).name)+(flexible?'&amp;flex=1':'');
}
// Past listings have their own sources and never enter the calendar or My Trips.
function pastAppearances(id) {
  const past = d.past_events.filter(e => e.chef_ids.includes(id));
  if (!past.length) return '';
  const rows = past.map(e => {
    const dates = dateLabel(e.date) + (e.end_date ? ' – ' + dateLabel(e.end_date) : '');
    return `<li><b>${esc(dates)}</b><div><strong>${esc(e.title)}</strong>
      <div>${esc(e.location)}</div></div>${link(e.source,'Event source')}</li>`;
  });
  return `<section class="profile-section past-events"><h2>Past appearances</h2>
    <ul class="appearances">${rows.join('')}</ul></section>`;
}

function profileUpdates(id) {
  const events = liveEvents().filter(e => e.chef_ids.includes(id));
  const news = d.news.filter(n => n.chef_ids.includes(id));
  return (events.length ? `<section class="profile-section"><h2>Pop-ups &amp; events</h2>
    <a class="source" href="${calendarLink(id,!events.some(e=>e.date.length===10))}">View in calendar →</a>
    <ul class="appearances">${appearances(events,true)}</ul></section>` : '') +
    (news.length ? `<section class="profile-section"><h2>Chef news</h2>${news.map(n =>
      `<p>${dateLabel(n.date)} · ${link(n.source,n.headline)}</p>`).join('')}</section>` : '');
}
(function setupNews() {
  const panel = $('updates'), toggle = $('toggleNews'), motion = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = motion.matches, index = 0, stories = [], eventCount;
  function show(delta) {
    index = (index + delta + stories.length) % stories.length;
    stories.forEach((node,i) => {
      node.inert = i !== index;
      node.classList.toggle('current',i === index);
    });
    $('position').textContent = (index+1)+' / '+stories.length;
  }
  function setPaused(value) {
    paused = value;
    toggle.textContent = paused ? 'Play' : 'Pause';
    $('headlines').setAttribute('aria-live',paused?'polite':'off');
  }
  function fill() {
    const events = liveEvents();
    eventCount = events.length;
    $('schedule').hidden = !events.length;
    $('appearances').innerHTML = appearances(events);
    const items = d.news.flatMap((n,i) => [n,events[i]]).concat(events.slice(d.news.length)).filter(Boolean);
    panel.hidden = !items.length;
    $('newsTools').hidden = items.length < 2;
    $('headlines').innerHTML = items.map(item =>
      `<div><b>${item.title?'Event':'News'} · ${dateLabel(item.date)}</b> ${link(item.source,
        item.title ? item.title+' — '+item.location : item.headline)}</div>`).join('');
    stories = [...$('headlines').children];
    index = 0;
    if(stories.length) show(0);
  }
  for(const id of ['prevNews','nextNews']) $(id).onclick = () => {
    setPaused(true);
    show(id==='prevNews'?-1:1);
  };
  toggle.onclick = () => setPaused(!paused);
  motion.addEventListener('change', () => { if(motion.matches) setPaused(true); });
  setPaused(paused);
  fill();
  setInterval(() => {
    if(document.hidden) return;
    if(liveEvents().length !== eventCount) {
      fill();
      if(!$('guideHub').hidden) guides.refreshEvents();
      else if(trips.isOpen()) trips.route();
      else if(eventCalendar.isOpen()) eventCalendar.refresh();
      else if(view==='chefs') render();
      if(!$('profile').hidden) showProfile();
      return;
    }
    if(stories.length > 1 && !paused && panel.offsetWidth && !panel.matches(':hover') &&
       !$('headlines').matches(':focus-within') && !$('schedule').open) show(1);
  },9000);
})();
