// Plot the same filtered, deduplicated venues as the directory, using city-level points.
const restaurantMap = (() => {
  const viewport = $('viewport'), canvas = $('canvas'), pins = $('pins'), panel = $('places');
  const levels = [1, 1.6, 2.5, 4, 6];
  let level = 0, places = [], active = [], groups = [];
  const total = list => list.reduce((sum, p) => sum + p.entries.length, 0);
  const quantity = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const city = p => p.name.split(',')[0];
  const street = $('street');
  const precision = {venue:'Venue pin', property:'Property pin', street:'Estimated street location'};
  let pinned;

  function closePin() {
    if (!pinned) return;
    const previous = pinned;
    pinned = null;
    street.replaceChildren();
    street.hidden = true;
    viewport.inert = false;
    const current = panel.querySelector('[aria-current]');
    if (current) {
      current.removeAttribute('aria-current');
      current.textContent = 'Show pin';
    }
    if (location.hash === '#map/' + previous.id) {
      history.replaceState(null, '', '#map');
      document.title = 'Restaurant map — Chef Hub';
    }
  }

  function streetView(venue) {
    const point = venue.location;
    const {latitude:lat, longitude:lon} = point;
    const dy = point.precision === 'venue' ? .0018 : .003;
    const dx = dy * 1.45 / Math.cos(lat * Math.PI / 180);
    const params = new URLSearchParams({
      bbox: [lon-dx,lat-dy,lon+dx,lat+dy].join(','),
      layer: 'mapnik', marker: [lat,lon].join(',')
    });
    const url = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=18/${lat}/${lon}`;
    return {url,accuracy:precision[point.precision],frame:`<iframe title="${esc('Street map for '+venue.name)}" src="https://www.openstreetmap.org/export/embed.html?${esc(params)}"></iframe>`};
  }

  function showPin(venue) {
    if (pinned === venue) return true;
    const place = places.find(p => p.entries.some(e => e.venue === venue));
    if (!place) return false;
    select([place], false);
    pinned = venue;
    const {frame,url,accuracy} = streetView(venue);
    street.innerHTML = `<div class="street-head">
      <a href="#map" class="place-back">← US map</a>
      <h3>${esc(venue.name)}</h3><p>${esc(venue.location.address)}</p>
      <div class="pin-meta"><strong>${accuracy}</strong> ${mapLink(venue)} ${link(url,'Open map')}</div>
      </div>${frame}`;
    street.hidden = false;
    viewport.inert = true;
    const current = [...panel.querySelectorAll('.pin-link')].find(a => a.hash === location.hash);
    if (current) {
      current.setAttribute('aria-current', 'location');
      current.textContent = 'On map';
      const article = current.closest('article');
      panel.firstElementChild.scrollTop = article.offsetTop - panel.querySelector('.place-head').offsetHeight;
    }
    street.querySelector('.place-back').focus({preventScroll:true});

    return true;
  }

  function highlight() {
    for (const pin of pins.children) {
      if (pin.dataset.group === undefined) continue;
      const group = groups[pin.dataset.group];
      pin.setAttribute('aria-pressed', group.members.some(p => active.includes(p)));
    }
  }

  function draw() {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || $('mapPanel').hidden) return;
    const compact = window.matchMedia('(max-width:600px)').matches;
    const gap = compact ? 32 : 43;
    // Anchor each cluster on the busiest destination. Re-cluster in screen pixels on zoom.
    groups = [];
    for (const place of places) {
      const [x, y] = d.destinations[place.name];
      const left = Math.max(gap / 2, Math.min(width - gap / 2, x * width / 975));
      const top = Math.max(gap / 2, Math.min(height - gap / 2, y * height / 610));
      const nearby = groups.find(g => Math.hypot(left - g.left, top - g.top) < gap);
      if (nearby) nearby.members.push(place);
      else groups.push({left, top, members:[place]});
    }
    pins.replaceChildren();
    const boxes = [];
    groups.forEach(({left, top, members}, i) => {
      const n = total(members);
      const button = document.createElement('button');
      button.className = n > 1 ? 'pin many' : 'pin';
      button.style.left = left + 'px';
      button.style.top = top + 'px';
      button.textContent = n;
      button.dataset.group = i;
      button.title = members.map(p => p.name).join(' · ') + ' — ' + quantity(n, 'venue');
      button.setAttribute('aria-label', button.title);
      button.onclick = () => select(members);
      pins.append(button);
      boxes.push([left-gap/2, top-gap/2, left+gap/2, top+gap/2]);
    });
    // Only display place names when there's space beside the marker.
    if (!compact || level > 0) for (const {left, top, members} of groups) {
      if (total(members) === 1 && !level && places.length > 10) continue;
      const tag = document.createElement('span');
      tag.className = 'place-label';
      tag.textContent = city(members[0]) + (members.length > 1 ? ' +' + (members.length - 1) : '');
      tag.setAttribute('aria-hidden', 'true');
      pins.append(tag);
      const w = tag.offsetWidth;
      const x = [left + gap/2 + 4, left - gap/2 - 4 - w].find(x =>
        x > 4 && x+w < width-4 && !boxes.some(([l,t,r,b]) =>
          x < r && x+w > l && top-10 < b && top+10 > t));
      if (x === undefined) tag.remove();
      else {
        tag.style.left = x + 'px';
        tag.style.top = top + 'px';
        boxes.push([x-4,top-10,x+w+4,top+10]);
      }
    }
    highlight();
  }

  function venueHTML({venue, rows}) {
    const chefsHere = rows.map(({c}) =>
      `<a class="profile-link" href="#chef/${esc(c.id)}">${esc(c.name)}</a>`).join(' &amp; ');
    const point = venue.location;
    const details = point ? `<p class="meta">${esc(point.address)}</p>
      <details><summary>Location sources</summary>Checked ${esc(point.reviewed_on)} · ${precision[point.precision]}<br>
      ${link(point.source,'Address')}${point.source !== point.pin_source ? ' · '+link(point.pin_source,'Coordinates') : ''}</details>` : '';
    return `<article class="map-venue"><h4>${esc(venue.name)}</h4>${nearby.badge(venue.id)}${awards(venue)}${dining.info(venue)}${chefsHere}${details}
      <div class="links">${pinLink(venue)} ${mapLink(venue)} ${link(venue.source, 'Venue source')} ${diningActions(venue)}</div></article>`;
  }

  function select(list, focus = true) {
    if (focus) closePin();
    active = list;
    const current = list.length ? list : places;
    const single = current.length === 1;
    const heading = !current.length ? 'No matching venues' :
      single ? current[0].name : list.length ? 'Nearby destinations' : 'Destinations';
    const desc = !current.length ? 'Try a different search or reset your filters.' :
      quantity(total(current), 'listed venue') + (single ? '' : ' · Choose a destination');
    const body = single ? current[0].entries.map(venueHTML).join('') :
      current.map(p => `<button class="place-row" data-place="${esc(p.name)}">${esc(p.name)}<small>${p.entries.length}</small></button>`).join('');
    panel.innerHTML = `<div class="scroll"><div class="place-head">
      ${list.length && places.length > 1 ? '<button class="place-back">← All destinations</button>' : ''}
      <h3 tabindex="-1">${esc(heading)}</h3><p>${esc(desc)}</p></div>${body}</div>`;
    highlight();
    if (focus) {
      panel.querySelector('h3').focus({preventScroll:true});
      if (window.innerWidth <= 820) panel.scrollIntoView({block:'nearest'});
    }
  }

  panel.addEventListener('click', event => {
    if (event.target.closest('.place-back')) select([]);
    const button = event.target.closest('[data-place]');
    if (!button) return;
    const place = places.find(p => p.name === button.dataset.place);
    select([place]);
    const [x, y] = d.destinations[place.name];
    viewport.scrollTo(canvas.clientWidth*x/975 - viewport.clientWidth/2,
                      canvas.clientHeight*y/610 - viewport.clientHeight/2);
  });

  function zoom(next) {
    const ratio = levels[next] / levels[level];
    const x = viewport.clientWidth/2, y = viewport.clientHeight/2;
    const left = (viewport.scrollLeft+x)*ratio-x, top = (viewport.scrollTop+y)*ratio-y;
    level = next;
    canvas.style.width = 100*levels[level] + '%';
    $('zoomIn').disabled = level === levels.length-1;
    $('zoomOut').disabled = $('fitMap').disabled = !level;
    viewport.scrollTo(left, top);
    draw();
  }
  $('zoomIn').onclick = () => zoom(level+1);
  $('zoomOut').onclick = () => zoom(level-1);
  $('fitMap').onclick = () => zoom(0);
  new ResizeObserver(draw).observe(viewport);

  let drag;
  viewport.addEventListener('pointerdown', e => {
    if (!level || e.pointerType !== 'mouse' || e.button || e.target.closest('button')) return;
    viewport.setPointerCapture(e.pointerId);
    drag = [e.clientX + viewport.scrollLeft, e.clientY + viewport.scrollTop];
  });
  viewport.addEventListener('pointermove', e => {
    if (drag) viewport.scrollTo(drag[0]-e.clientX, drag[1]-e.clientY);
  });
  viewport.addEventListener('lostpointercapture', () => { drag = null; });

  function update(byVenue) {
    closePin();
    const grouped = new Map();
    for (const [id, rows] of byVenue) {
      const venue = venues.get(id), name = cityLabel(venue);
      if (!grouped.has(name)) grouped.set(name, {name, entries:[]});
      grouped.get(name).entries.push({venue, rows});
    }
    places = [...grouped.values()].sort((a,b) =>
      b.entries.length - a.entries.length || a.name.localeCompare(b.name));
    for (const p of places) p.entries.sort((a,b) => nearby.compare(a.venue.id,b.venue.id) || a.venue.name.localeCompare(b.venue.name));
    $('count').textContent = quantity(byVenue.size, 'listed venue') + ' · ' + quantity(places.length, 'destination');
    select([], false);
    zoom(0);
  }
  function clearResults(){
    closePin();
    places=[];
    active=[];
    groups=[];
    panel.replaceChildren();
    pins.replaceChildren();
  }
  return {update, clearResults, showPin, closePin, streetView, route: () => pinned ? '#map/'+pinned.id : '#map'};
})();
