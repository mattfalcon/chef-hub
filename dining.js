// Match all three choices against the same branch, even for multi-venue chefs.
const dining = (() => {
  const fields = ['cuisine','price','experience'];
  const details = d.venues.flatMap(v => v.dining ? [v.dining] : []);
  for (const field of ['cuisine','experience']) {
    const tags = new Set(details.flatMap(row => row[field+'s']));
    for (const tag of [...tags].sort((a,b)=>a.localeCompare(b))) {
      $(field).add(new Option(tag,tag));
    }
  }
  const tiers = {'$':'Budget','$$':'Moderate','$$$':'Upscale','$$$$':'Splurge'};
  for (const [price,label] of Object.entries(tiers)) {
    $('price').add(new Option(price+' · '+label,price));
  }
  if (details.some(row=>!row.price)) $('price').add(new Option('Price unlisted','unknown'));
  for (const id of fields) {
    $(id).onchange=()=>{
      if ($(id).value && ['former','review'].includes($('status').value)) $('status').value='all';
      render();
    };
  }

  function filter() {
    const [cuisine,price,experience] = fields.map(id=>$(id).value);
    $('priceGuide').hidden=!price || price==='unknown';
    if (!cuisine && !price && !experience) return null;
    return ({dining: row}) => row &&
      (!cuisine || row.cuisines.includes(cuisine)) &&
      (!price || (row.price || 'unknown')===price) &&
      (!experience || row.experiences.includes(experience));
  }

  function info(venue,full=false) {
    const row=venue.dining;
    if (!row) return '';
    const price=row.price
      ? `<span class="price-tier" aria-label="${tiers[row.price]} estimate">${row.price}</span>`
      : 'Price unlisted';
    const selected = $('experience').value;
    const experiences = full ? row.experiences :
      [row.experiences.includes(selected) ? selected : row.experiences[0]];
    const tags = [...row.cuisines,...experiences].map(esc).join(' · ');
    const sources = full ? `<div class="dining-sources">
      ${link(row.source,'Dining details')} ${row.price_source?link(row.price_source,'Price source'):''}
      <span>${row.price?'Estimated price · ':''}Reviewed ${esc(row.reviewed_on)}</span>
    </div>` : '';
    return `<div class="dining-info">${price} · ${tags}</div>${sources}`;
  }

  return {fields,filter,info,clear(){for (const id of fields) $(id).value=''}};
})();
