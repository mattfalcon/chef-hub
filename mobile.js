// Reuse the directory's filter state and controls across breakpoints.
const mobileDirectory = (() => {
  const small = matchMedia('(max-width: 760px)');
  const directory = $('directory');
  const switcher = directory.querySelector('.switch');
  const show = $('showFilter');
  const discover = directory.querySelector('.discover');
  const bar = directory.querySelector('.bar');
  const searchHint = $('q').placeholder;
  const groups = new Map();
  for (const tag of categories) {
    if (tag==='Saved') continue;
    if (tag==='All chefs') {
      show.add(new Option('All shows & categories',tag));
      continue;
    }
    const name = tag.startsWith('Top Chef Masters') ? 'Top Chef Masters' :
      tag.startsWith('MasterChef') ? 'MasterChef' :
      tag.startsWith('Hell’s Kitchen') ? 'Hell’s Kitchen' :
      tag.startsWith('Top Chef') ? 'Top Chef' :
      tag.startsWith('TOC') ? 'Tournament of Champions' :
      tag.startsWith('24 in 24') ? '24 in 24' : 'Other categories';
    if (!groups.has(name)) {
      const group = document.createElement('optgroup');
      group.label = name;
      groups.set(name,group);
      show.append(group);
    }
    groups.get(name).append(new Option(label(tag),tag));
  }

  function expand(open) {
    directory.classList.toggle('expanded',open);
    $('mapFilters').setAttribute('aria-expanded',String(open));
  }
  function position() {
    if (small.matches) {
      directory.prepend(switcher);
      $('quickTools').prepend($('nearToggle'));
      show.before(discover);
      $('quickTools').append($('clear'));
    } else {
      directory.querySelector('.results').append(switcher);
      bar.before(discover);
      $('quickTools').before($('nearToggle'));
      bar.append($('clear'));
    }
    $('q').placeholder=small.matches?'Search directory':searchHint;
    $('clear').textContent=small.matches?'Reset':'Reset filters';
    expand(false);
  }
  small.addEventListener('change',position);
  position();

  show.onchange=()=>{category=show.value;render()};
  $('quickSaved').onclick=()=>{
    category=category==='Saved'?'All chefs':'Saved';
    render();
  };
  directory.addEventListener('keydown',event=>{
    if(event.key==='Escape' && directory.classList.contains('expanded') && !$('q').matches(':focus')){
      expand(false);
      $('mapFilters').focus();
    }
  });
  $('activeChoices').onclick=e=>{
    const item=e.target.closest('[data-remove]');
    if (!item) return;
    const key=item.dataset.remove;
    if(key==='show') category='All chefs';
    else if(key==='state'){
      $('state').value='';
      cityOptions();
    }else $(key).selectedIndex=0;
    render();
    $('mapFilters').focus({preventScroll:true});
  };

  function sync(){
    const active=[];
    const add=(key,value)=>active.push([key,value]);
    if(category!=='All chefs' && category!=='Saved') add('show',label(category));
    if($('state').value) add('state',stateNames[$('state').value] || $('state').value);
    if($('city').value) add('city',$('city').value);
    for(const id of dining.fields) if($(id).value) add(id,$(id).selectedOptions[0].text);
    if($('booking').value) add('booking',$('booking').selectedOptions[0].text);
    if(view!=='map' && $('status').selectedIndex>0) add('status',$('status').selectedOptions[0].text);
    if(view==='chefs' && !nearby.active && $('sort').selectedIndex>0) add('sort',$('sort').selectedOptions[0].text);
    $('activeChoices').innerHTML=active.map(([key,value])=>
      `<button data-remove="${key}" aria-label="Remove ${esc(value)} filter">${esc(value)} <span aria-hidden="true">×</span></button>`).join('');
    show.value=category==='Saved'?'All chefs':category;
    $('mapFilters').textContent=active.length?'Filters ('+active.length+')':'Filters';
    const favorites=category==='Saved';
    $('quickSaved').setAttribute('aria-pressed',favorites);
    $('quickSaved').firstElementChild.textContent=favorites?'♥':'♡';
  }
  function revealSearch(){
    if (small.matches && $('q').getBoundingClientRect().top < switcher.offsetHeight)
      $('q').scrollIntoView({block:'start'});
  }
  return {sync,expand,revealSearch};
})();
