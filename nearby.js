// Distances live only in this page. Never put a device position in links or storage.
const nearby = (() => {
  const panel=$('nearPanel'), toggle=$('nearToggle'), locate=$('nearLocate');
  const center=$('nearCity'), radius=$('nearRadius'), message=$('nearMessage');
  for (const city of Object.keys(d.city_centers).sort()) center.add(new Option(city,city));
  let miles=null, request=0;

  function distance(a,b) {
    const rad=Math.PI/180;
    const h=Math.sin((b.latitude-a.latitude)*rad/2)**2 +
      Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin((b.longitude-a.longitude)*rad/2)**2;
    return 3958.76*2*Math.asin(Math.sqrt(Math.min(1,h)));
  }
  function stopWaiting() {
    request++;
    locate.disabled=false;
    locate.textContent='Use my location';
  }
  function reset() {
    stopWaiting();
    miles=null;
    panel.hidden=true;
    toggle.setAttribute('aria-expanded','false');
    center.value='';
    radius.value='10';
    message.textContent='';
  }
  function apply(origin,label) {
    stopWaiting();
    miles=new Map();
    for(const v of d.venues) if(v.location) miles.set(v.id,distance(origin,v.location));
    message.textContent=label+' · Straight-line estimates, not driving distances.';
    $('state').value='';
    cityOptions();
    $('city').value='';
    $('status').value='all';
    if(view==='chefs') view='venues';
    render();
    panel.scrollIntoView({block:'nearest'});
  }
  function close() {
    reset();
    render();
    toggle.focus({preventScroll:true});
  }
  toggle.onclick=()=>{
    if(!panel.hidden) return close();
    panel.hidden=false;
    toggle.setAttribute('aria-expanded','true');
    panel.scrollIntoView({block:'nearest'});
    locate.focus({preventScroll:true});
  };
  $('nearClose').onclick=close;
  panel.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.stopPropagation();close()}
  });
  center.onchange=()=>{
    if(!center.value) {
      stopWaiting();
      miles=null;
      message.textContent='';
      return render();
    }
    apply(d.city_centers[center.value],'From the city center of '+center.value);
  };
  radius.onchange=()=>{if(miles)render()};
  locate.onclick=()=>{
    const token=++request;
    const current=()=>token===request && !panel.hidden;
    function fail(error) {
      if(!current()) return;
      stopWaiting();
      const why=error?.code===1?'Location access was denied.':error?.code===3?
        'The location request timed out.':'Location is unavailable here.';
      message.textContent=why+' Choose a city or try again.'+(miles?' Your previous results are still shown.':'');
    }
    locate.disabled=true;
    locate.textContent='Locating…';
    message.textContent='Waiting for your browser to find your location.';
    try {
      if(!navigator.geolocation) return fail();
      navigator.geolocation.getCurrentPosition(({coords})=>{
        if(!current()) return;
        if(!Number.isFinite(coords?.latitude) || !Number.isFinite(coords?.longitude) ||
          Math.abs(coords.latitude)>90 || Math.abs(coords.longitude)>180) return fail();
        center.value='';
        apply(coords,coords.accuracy>1609?'From your approximate location (low accuracy)':'From your location');
      },fail,{maximumAge:0,timeout:12000,enableHighAccuracy:false});
    } catch { fail() }
  };
  window.addEventListener('hashchange',()=>{
    if(locate.disabled){
      stopWaiting();
      message.textContent=miles?'Previous distances still shown.':'Location request cancelled.';
    }
  });
  const compare=(id,other)=>miles ? miles.get(id)-miles.get(other) : 0;
  function badge(id) {
    if(!miles?.has(id)) return '';
    const value=miles.get(id);
    return '<span class="near-distance">'+(value<0.1?'&lt;0.1':value.toFixed(1))+' mi</span>';
  }
  return {reset,compare,badge,get active(){return !!miles},
    accepts:row=>!miles || (row.status==='listed' && miles.get(row.venue_id)<=Number(radius.value))};
})();
