// City pages use the same branch, event and trip IDs as the directory.
const guides = (() => {
  const hub = $('guideHub');
  const cities = new Map([
    ['houston',{city:'Houston',state:'TX',first:['jun','hugos','blind-goat'],
      intro:'Share a few plates at Jūn, plan a Sunday brunch in Montrose or try Gulf seafood in Rice Village.'}],
    ['new-orleans',{city:'New Orleans',state:'LA',first:['peche','compere-lapin','emerils'],
      intro:'Gather around a wood-grilled fish, try a Caribbean favorite or settle in for a Louisiana tasting menu.'}],
    ['chicago',{city:'Chicago',state:'IL',first:['frontera','goat','alinea'],
      intro:'Try regional Mexican cooking on Clark Street, share plates in the West Loop or settle in for a tasting menu in Lincoln Park.'}],
    ['new-york',{city:'New York',state:'NY',also:['Brooklyn, NY'],first:['red-rooster','le-bernardin','huso'],
      intro:'Plan a gospel brunch in Harlem, try seafood in Midtown or head across the river for Italian cooking near Brooklyn Bridge Park.'}],
    ['las-vegas',{city:'Las Vegas',state:'NV',also:['Henderson, NV'],first:['hell','stubborn-vegas','border-grill'],
      intro:'Try beef Wellington on the Strip, share brunch at Mandalay Bay or head off the Strip for a bowl of noodles in Henderson.'}],
    ['los-angeles',{city:'Los Angeles',state:'CA',
      also:['Venice, CA','Studio City, CA','Playa del Rey, CA','Pacific Palisades, CA','Canoga Park, CA','Malibu, CA'],
      first:['osteria-mozza','goatla','ramen-hood'],
      intro:'Start at Grand Central Market, share plates in the Arts District or head west for dinner by the beach. Events include nearby Malibu.'}],
    ['austin',{city:'Austin',state:'TX',first:['franklin-bbq','suerte-austin','uchi-austin'],
      intro:'Get in line for brisket on East 11th, share suadero tacos on East 6th or sit down for omakase on South Lamar.'}],
    ['nashville',{city:'Nashville',state:'TN',first:['princes-south','chauhan','henrietta-red'],
      intro:'Pick your heat at Prince’s, stop for Indian cooking in the Gulch or spend an evening at a Germantown oyster bar.'}],
    ['san-francisco',{city:'San Francisco',state:'CA',first:['state-bird','mister-jius','tonys-pizza'],
      intro:'Try the small plates on Fillmore, head to Chinatown for a banquet or join the pizza waitlist in North Beach.'}],
    ['miami',{city:'Miami',state:'FL',also:['Miami Beach, FL','Coral Gables, FL','Surfside, FL'],calendarLabel:'Miami area, FL',
      first:['la-trova','los-fuegos','ariete'],
      intro:'Spend an evening in Little Havana or try live-fire cooking in Miami Beach. The guide also covers Coral Gables and Surfside.'}],
    ['seattle',{city:'Seattle',state:'WA',also:['Bellevue, WA','SeaTac, WA'],first:['sushi-kashiba','musang','joule'],
      intro:'Try sushi at Pike Place Market, head to Beacon Hill for Filipino cooking or cross the lake for dinner in Bellevue. The SeaTac stop is past security.'}],
    ['portland',{city:'Portland',state:'OR',first:['kann','nongs-ankeny','le-pigeon'],
      intro:'Share Haitian dishes cooked over fire, pick up Thai chicken and rice on Ankeny Street or book a seat at the chef’s counter at Le Pigeon.'}],
    ['boston',{city:'Boston',state:'MA',also:['Cambridge, MA','Somerville, MA'],first:['row-34-seaport','flour-south-end','sarma'],
      intro:'Start with a sticky bun in the South End, try oysters in the Seaport or cross the Charles for small plates in Cambridge and Somerville.'}],
    ['philadelphia',{city:'Philadelphia',state:'PA',also:['Bala Cynwyd, PA'],first:['kalaya','zahav','friday-saturday-sunday'],
      intro:'Try southern Thai cooking in Fishtown, look for a bar seat at Zahav or plan a tasting menu near Rittenhouse Square. The guide also covers Bala Cynwyd.'}],
    ['washington-dc',{city:'Washington',title:'Washington, DC',state:'DC',first:['dogon','the-dabney','rasika-penn'],
      intro:'Start on the Southwest waterfront at Dōgon, try a wood-fired dinner in Blagden Alley or head to Penn Quarter for Indian cooking.'}],
    ['atlanta',{city:'Atlanta',state:'GA',also:['Decatur, GA','Norcross, GA'],first:['gun','talat-market','lazy-betty'],
      intro:'Meet the cooks at your table at Gunshow, try Thai dishes in Summerhill or plan a tasting menu in Midtown. Explore Decatur and Norcross, too.'}],
    ['dallas-fort-worth',{city:'Dallas',title:'Dallas–Fort Worth',state:'TX',also:['Fort Worth, TX','Farmers Branch, TX','Plano, TX'],first:['roots-table','tatsu-dallas','waters-fw'],
      intro:'Start with fried chicken in Farmers Branch, book a sushi counter in Dallas or head west to Fort Worth for seafood. Find dry-aged steaks in Plano, too.'}],
    ['denver',{city:'Denver',state:'CO',also:['Aurora, CO','Boulder, CO'],first:['fox-and-hen','wolfs-tailor','annette'],
      intro:'Try breakfast in Highland, plan a tasting menu in Sunnyside or visit Stanley Marketplace in Aurora. Head to Boulder for a taste of northern Italy.'}],
    ['san-diego',{city:'San Diego',state:'CA',also:['Carlsbad, CA','Oceanside, CA'],first:['animae','addison-sd','wrench-rodent'],
      intro:'Try Filipino flavors downtown or settle in for a tasting menu at Addison. Heading up the coast? Stop in Carlsbad for French cooking or Oceanside for sushi.'}],
    ['minneapolis',{city:'Minneapolis',state:'MN',also:['Saint Paul, MN'],first:['indigena','vinai','myriel'],
      intro:'Explore Indigenous cooking at Indígena, share a Hmong meal at Vinai or cross the river to Saint Paul for a seat at Myriel’s bar.'}]
  ]);
  const base = slug => '#guide/'+slug;
  const people = new Map();
  for (const row of d.affiliations) {
    if (row.status!=='listed') continue;
    if (!people.has(row.venue_id)) people.set(row.venue_id,[]);
    people.get(row.venue_id).push(chefs.get(row.chef_id));
  }
  for (const guide of cities.values()) {
    guide.label=guide.calendarLabel || cityLabel(guide);
    guide.places=new Set([cityLabel(guide),...(guide.also||[])]);
    const rank=v=>guide.first.includes(v.id)?guide.first.indexOf(v.id):Infinity;
    guide.tables=d.venues.filter(v=>people.has(v.id) && guide.places.has(cityLabel(v)))
      .sort((a,b)=>rank(a)-rank(b) || a.name.localeCompare(b.name));
  }

  // Original skyline silhouettes shared by the directory and guide banners.
  function skyline(slug,context='card') {
    const towers = {
      'san-diego': `
      <path fill="#c38261" d="M0 134v-30l29-10 58-5 93 40 99-31 73-20 68 4v52Z"/>
      <path fill="#537579" d="M106 136v-36h20V77h20v20h11V65h25v47h15V77l12-15 12 15v17h18v-7h20v41h16V67h13V48h21v57h32V86h19v50Z"/>
      <path fill="#283f46" d="M100 136v-22h34V90h17v29h19V84h23v44h15v-22h32V58h24v34h19v33h23v-23h15V88h25v48Z"/>
      <path stroke="#fbe0a0" stroke-width="3" d="M246 66v34m8-34v34m42-44v41m7-41v41m-124-6v21m7-21v21"/>
      <path fill="#467779" d="M0 130h420v21H0Z"/>
      <path stroke="#f9d8a2" stroke-width="2" d="M15 138h38m60 4h109m28-5h48m36 7h48"/>
      <path fill="none" stroke="#234739" stroke-width="6" d="M32 148Q65 80 49 40M94 146Q71 99 99 70M389 149q-23-48-7-96"/>
      <path fill="#234739" d="M51 44Q17 10 0 48q25-11 46-3-29 0-36 37 17-20 39-34 10 21 10 37 14-21-4-39 27 5 37 16-4-33-37-23 17-21 28-20-21-8-32 17Q43 7 23 19Z
      M99 72Q77 46 65 72q18-7 32 2-23 5-17 25l20-23q20 8 24 22 10-18-19-25 24-7 30 0-9-24-32-5l5-20q-13 4-9 24ZM382 54Q357 20 330 55q22-7 45-1-35 8-30 35l34-31q29 12 31 34 17-21-21-39 19-7 31-2-12-22-33-2 2-15 13-27-21 4-18 32Z"/>
      <path fill="#fff6db" d="M123 131l32-48v48Zm36-36 12 36h-12Z"/><path fill="#813f30" d="M118 134h60l-11 7h-40Z"/>`,
      minneapolis: `
      <path fill="#709296" d="M25 136v-26h43V84h28v18h12V62h24v53h36V60h24v28h34V67h27V43h26v56h25V78h38v58Z"/>
      <path fill="#304c58" d="M72 127v-17h38V89h20V67l8-7V44h12V33h7V14h3v19h8v11h11v16l9 7v49h22V36h34v75h27V83h30V58l17 10 18 23v34Z"/>
      <path stroke="#f5d79e" stroke-width="3" d="M143 53v35m8-35v35m8-45v45m8-35v35m8-35v35m43-45v59m9-59v59m9-59v59m74-29v29m9-21v21"/>
      <path fill="#285044" d="M0 132V92q11-17 33 0 21-40 47 5 18-5 26 21h211q8-24 23-14 3-38 35-19 25-21 45-4v51Z"/>
      <path fill="#548490" d="M0 125h420v26H0Z"/>
      <path fill="#bc8053" d="M0 138v-31h420v31h-17a24 18 0 0 0-48 0h-17a24 18 0 0 0-48 0h-17a24 18 0 0 0-48 0h-17a24 18 0 0 0-48 0h-17a24 18 0 0 0-48 0H78a24 18 0 0 0-48 0Z"/>
      <path stroke="#f3d6a0" stroke-width="3" d="M0 108h420M25 144h60m20-4h78m47 5h54m14-6h52m8 6h27"/>
      <path fill="#e0af78" d="M0 99h420v4H0Z"/>`,
      'dallas-fort-worth': `
      <path fill="#a57865" d="M0 146v-41h29V87h33v32h55V80h39v26h63V73h36v36h66V83h22v-8h10v8h26v30h41v33Z"/>
      <path fill="#2b4643" d="M79 145 84 54h7l6 91Zm62 0V90h33V42h4V30h30v12h4v76h21V87l15-24h16l-15 24v35h22V53h44v65h22V98h14v19h45v28Z"/>
      <path fill="none" stroke="#a2c5a1" stroke-width="3" d="M179 115V42h4v-8h21v8h4v73m68-4V58h34v53"/>
      <circle cx="87" cy="50" r="26" fill="#314c4b"/>
      <path stroke="#f5cf8a" stroke-width="2" fill="none" d="M65 39h44M62 50h50M65 61h44M87 25v50m0-50q-33 25 0 50 33-25 0-50Z"/>
      <path fill="#21372e" d="M0 151v-19h47v-15h17v15h60v-26h59v19h75v-16h40v17h79v-7h43v32Z"/>
      <path fill="none" stroke="#f0c992" stroke-width="3" d="M0 136h145M16 135Q73 41 130 135M73 88v47m-23 0v-37m46 37V98m99-26v35m93-40v29m10-29v29"/>`,
      denver: `
      <path fill="#768c95" d="M0 105 86 50l35 18 60-55 58 58 32-21 30 27 50-34 69 54v44H0Z"/>
      <path fill="#fff7e7" d="m136 54 45-41 41 41-34-18-7 12-12-10Zm183 11 32-22 29 23-26-11-8 9-3-6ZM60 67l26-17 24 13-24-4Z"/>
      <path fill="#50666d" d="M0 116 114 77l55 25 89-30 42 11 65-15 55 28v48H0Z"/>
      <path fill="#34464b" d="M0 145v-25h64V92h24v11h17V79h39v51h21V69h33v41h15V52h34v66h17V82q0-30 25-30h13v77h28V98h23v18h38v9h29v20Z"/>
      <path stroke="#ecc28c" stroke-width="3" d="M114 89v29m10-29v29m10-29v29m40-40v28m10-28v28m37-46v48m8-48v48m9-48v48m33-27h23m-23 9h23m-23 9h23m-23 9h23"/>
      <path fill="#223f38" d="M0 151v-14h21l13-48 13 48h10l9-23 9 23h56v-16h63v8h21v-15h33v14h48v-12h20v21h42l13-49 14 49h10l8-24 10 24h17v14Z"/>`,
      'washington-dc': `
      <path fill="#79949a" d="M0 145v-25h25v-16h28v16h23v-7h51v13h18v-20h49v18h136v-16h27v12h38v-13h25v38Z"/>
      <path fill="#f8e6be" d="M90 137 94 32l7-15 7 15 4 105Z"/>
      <path fill="#b89365" d="M101 17l7 15 4 105h-10Z"/>
      <path fill="#2a484b" d="M170 141v-28h12V99h47v-6h8V81h4c0-17 10-30 24-34V34h4V23h4v11h4v13c14 4 24 17 24 34h4v12h8v6h47v14h12v28Z"/>
      <path fill="#eddbb2" d="M236 99l35-15 35 15ZM240 78h62v4h-62zm-53 26h41v4h-41zm127 0h41v4h-41z"/>
      <path fill="none" stroke="#f4d598" stroke-width="3" d="M254 76q1-17 12-26m5 26V51m17 25q-1-17-12-26m-33 56v26m11-26v26m11-26v26m12-26v26m11-26v26m11-26v26m-108-19v14m10-14v14m10-14v14m10-14v14m100-14v14m10-14v14m10-14v14m10-14v14"/>
      <path fill="#244438" d="M0 151v-14h420v14ZM12 139q-26-38 9-36 4-30 33-11 33-5 24 23 23 9 7 24Zm96 0q-8-30 15-24 4-24 29-7 26 3 15 30zm247-2q-8-19 13-24-1-27 24-21 21-14 28 14v31z"/>
      <path fill="#ce8691" d="M4 115q-2-15 18-13 7-29 33-11 25-4 24 16l-26 3-11-7-10 12Zm369-4q-6-24 19-20 19-14 28 8v7l-24-4-4 8z"/>`,
      atlanta: `
      <path fill="#957269" d="M0 140v-25h30v-16h41v10h46V78h18v-9h28v36h16V60h23v30h75v16h24V82h22v37h28V93h45v24h24v23Z"/>
      <path fill="#364d4d" d="M0 144v-15h55v-14h31V78h10l8-19 9 19h9v47h25V91h24V55l14-16 14 16v45h17V49h5V35h6V24l7-18 7 18v11h6v14h5v75h14V78l15-13 16 13v45h52v-16h28v24h43v13Z"/>
      <path stroke="#efc784" stroke-width="3" d="M222 54v39m8-39v55m8-55v42m8-42v36m-69-28v31m8-31v31m8-31v31m81-16v23m7-23v23m7-23v23M98 86v22m7-22v22m7-22v22"/>
      <g fill="none" stroke="#263e38"><circle cx="332" cy="99" r="35" stroke-width="3"/><circle cx="332" cy="99" r="38" stroke-width="5" stroke-dasharray="4 8"/>
      <path d="M332 64v70m-35-35h70m-60-25 50 50m-50 0 50-50m-39 67 14-42 14 42" stroke-width="2"/></g>
      <path fill="#233f34" d="M0 151v-19h34l28-15 32 12 37-16 27 13h39v-17h34v23h30v-11h28v19h70q-6-24 19-22 12-30 42-8v41Z"/>
      <path fill="#e9b076" d="M9 132l57-19 68 7 18 13-47-7-20 8-28-7z"/>`,

      boston: `
      <path fill="#739098" d="M0 144v-20h45v-21h19v21h22V92h23v22h18V68h33V40l38-16v89h23V86h22V58h28v53h33v23h116v10Z"/>
      <path fill="#395665" d="M188 29l10-5v99h-10zm57 27V42h23v14zm-30 73V96h5V84l5-21 5 21v12h5v33z"/>
      <path stroke="#395665" stroke-width="3" d="M257 43V13m-6 29V27m11 15V29"/>
      <path stroke="#ffe4ac" stroke-width="3" d="M137 76v31m9-31v31m20-53 15-6m-15 17 15-6m-15 17 15-6m-15 17 15-6m69-13v35m7-35v35m7-35v35"/>
      <path fill="none" stroke="#f6ebd5" stroke-width="2" d="M0 126 58 53l63 73M18 126l40-73 42 73m-62 0 20-73 21 73"/>
      <path fill="#203a31" d="M0 124h136v-12h19V97h20v20h36v16h25v-12h48v-15h34v28h27v-21h35v14h40v19H0Zm52 0 4-82h4l5 82zm62-13V96h3V79l6-14 6 14v17h3v15z"/>
      <path fill="#fff5dc" d="M320 130h-32l32-46zm5 0V96l21 34zM54 137H15l39-58zm5 0v-38l20 38z"/>
      <path fill="#ad5938" d="M282 134h70l-12 10h-48zm-273 7h77l-9 10H17z"/>`,
      philadelphia: `
      <path fill="#89988d" d="M0 145v-33h24V91h20v39h16V76h17v33h48V89h23v28h20V65h17v19h28V44h28v73h21V82h20v45h68V88h22v20h22v-9h26v46Z"/>
      <path d="M68 136V82l12-9 9-24 11 24 8 9v54zm42 0V61l10-8 12-30 11 30 11 8v75zm74 0V50h8V29h15v107zm58 0V68h23v68z"/>
      <path fill="none" stroke="#314c47" stroke-width="3" d="M132 27V6m-43 47V31m107 0V13m5 18V9"/>
      <path stroke="#f5d79d" stroke-width="3" d="M79 86v32m10-48v47m10-32v31m22-49v42m11-65v65m11-42v42m49-58v57m9-71v71m19-56v50m10-50v50"/>
      <path fill="#203a31" d="M0 151v-18h51v-22h20v18h29v-15h31v23h32v-33h21v15h18v-9h36v15h32v-21h18v14h35V98h25v32h29v-12h17v20h26v13Z"/>
      <path fill="#995236" d="M229 149v-30h17v-11h39V90h8V67h6V52l8-14 8 14v15h6v23h8v18h39v11h16v30Z"/>
      <circle cx="307" cy="83" r="10" fill="#fff5dc"/><path stroke="#203a31" stroke-width="2" d="M307 76v7l6 2m-6-47V24"/>
      <path stroke="#f9daa3" stroke-width="4" d="M251 123v19m10-19v19m10-19v19m21-36v35m10-35v35m10-35v35m10-35v35m21-18v19m10-19v19m10-19v19"/>`,
      seattle: `
      <path fill="#8fa9af" d="M117 133l80-36 38-9 35-33 16-3 14 10 20 27 42 15 58 26v14H117Z"/>
      <path fill="#fcf7e8" d="M221 102l49-47 16-3 14 10 20 27-28-16 4 11-19-16-24 25 7-17Z"/>
      <path d="M0 150v-31h20v-18h24v26h57V91h15V67h20v37h20V55l5-11h15l5 11v36h13V77h19v46h14V97h24v39h48v-21h22v14h42v-20h19v21h38v20Z"/>
      <path stroke="#fbe6b3" stroke-width="3" d="M121 74v22m8-22v22m35-39v50m9-50v50m29-23v20m32 1v14m9-14v14"/>
      <g fill="#1f403b"><path d="M69 42l2-39 3 39 22 6 12 3-13 4-9 9H57l-9-9-13-4 11-3Z"/>
      <path fill="none" stroke="#1f403b" stroke-width="5" d="M58 61q15 30-9 83m36-83q-15 30 9 83M71 61v83"/>
      <path stroke="#edba79" stroke-width="3" d="M51 54h41M60 59h23"/>
      <path d="M0 149v-17h97v-19h14v10h33v-13h22v16h20v-19h25v15h44v10h31v17Zm286 0 15-15h23v-10h29v10h47l-10 15Zm-12 4h146v-4H274Z"/></g>`,
      portland: `
      <path fill="#8a9e93" d="M159 127l56-28 37-17 35-37 13 12 14 21 66 29 40 22v18H159Z"/>
      <path fill="#fff8e9" d="M227 94l25-12 35-37 13 12 14 21 28 13-33-9-16-15 4 17-15-19-18 26 5-17Z"/>
      <path d="M0 146v-35h24V79h23v41h12V98h15V55h15V41h10v14h12v49h14V76h24v29h20V89h25v28h32V95h22v27h28v-17h16v36Z"/>
      <path stroke="#f9d097" stroke-width="3" d="M31 85v19m8-19v19m45-42v31m8-31v31m8-31v31m33-10v11m8-11v11"/>
      <path fill="#203a31" d="M0 145v-10h26l10-17 10 17h47l12-28 14 28h22v10Zm329 0 18-38-8 3 13-28 14 28-9-3 17 33 14-30-9 3 16-37 17 37-10-3 18 35Z"/>
      <g fill="none" stroke="#793f35"><path stroke-width="5" d="M0 125h420m-332 25V84h68v66m70 0V84h68v66M88 95h68m70 0h68"/>
      <path stroke-width="2" d="M0 120l88-26 68 26 70-26 68 26 126-26M88 125l68-30v30l-68-30m138 30 68-30v30l-68-30M0 135h420"/></g>`,
      'san-francisco': `
      <path fill="#91ada7" d="M0 124Q64 69 129 112T238 93q42-27 90 3t92 16v39H0Z"/>
      <path d="M217 151v-39h21V84h13v22h11l10-76 10 76h11V78h19v39h19V64q0-15 9-22 10 7 10 22v59h9V77h16v24h23v36h22v14Z"/>
      <path stroke="#f7d591" stroke-width="3" d="M271 66v39m32-19v22m35-49v53m6-53v53m22-26v26"/>
      <g stroke="#a84932" fill="none">
        <path stroke-width="3" d="M0 114Q36 88 59 39q72 135 148-11 33 88 118 103"/>
        <path stroke-width="2" d="M15 102v28m14-44v44m15-65v65m34-61v59m15-40v40m15-30v30m15-25v25m15-26v26m15-30v30m15-40v40m15-56v56m39-64v64m14-42v42m15-28v28m15-17v17"/>
        <path stroke-width="5" d="M51 151V30m16 121V30m131 121V18m18 133V18M51 40h16M51 63h16M51 89h16m131-60h18m-18 28h18m-18 31h18"/>
      </g>
      <path fill="#203a31" d="M0 126h337v7H0zm0 25v-12h34l15 5h25v7zm179 0v-7h53v7zm98 0q43-26 75-20 33-24 68-12v32Z"/>`,
      miami: `
      <path d="M0 150v-26h25V96h24v15h44V75h19V50h24v61h10V81h24v46h47V74h11V57h25v58h18V92h23v30h31V81h32v29h20v-8h18v32h25v16Z"/>
      <path stroke="#ffe4ac" stroke-width="3" d="M118 61v49m6-49v49m6-49v49m102-45h17m-17 9h17m-17 9h17m-17 9h17m83-4h18m-18 8h18m-18 8h18"/>
      <g fill="#203a31">
        <path d="M0 142h118v-28h38V98h20V81h12V67h16v14h12v17h20v16h44v28h140v9H0Z"/>
        <path id="miami-palm-${context}" d="M47 144Q66 101 55 58Q34 60 23 85q-3-22 19-33-21-3-34 9 11-24 39-16-9-17-28-18 25-11 39 14 14-27 40-16-20 2-30 19 27-11 39 12-21-9-34-2 20 10 17 30-13-23-28-26 12 38-4 86Z"/>
        <use href="#miami-palm-${context}" transform="translate(373 16) scale(-.83 .9)"/>
      </g>
      <path stroke="#f5b697" stroke-width="4" d="M126 123h56m28 0h62m-146 9h56m28 0h62m-90-25h28m-20-17h12m-10 52v-26h9v26"/>`,
      austin: `
      <path d="M0 148v-32h27V89h24v21h12V72h30v28h18v22h94V82h24v27h16V50l7-9 6-21 6 21 7 9v62h12V79h26v36h29V57h28v44h24V82h18v34h12v32Z"/>
      <path stroke="#efc887" stroke-width="3" d="M70 79v28m8-28v28m8-28v28m165-52v48m7-62v62m7-48v48m80-80v55m7-55v55m7-55v55"/>
      <g fill="#203a31">
        <path d="M89 134v-27h28V91h15V78h-4v-5h5q1-23 19-29v-9h4V24h3v11h4v9q18 6 19 29h5v5h-4v13h15v16h28v27Z"/>
        <path d="M0 126h420v26h-14q-28-32-56 0h-12q-28-32-56 0h-12q-28-32-56 0h-12q-28-32-56 0h-12q-28-32-56 0H66q-28-32-56 0H0Z"/>
        <path d="M288 51q7-2 12 3l4-4 3 4q6-6 13-5-8 4-9 10l-7 4-7-4q-2-5-9-8zm32-24q8 0 11 4 4-6 11-5-9 4-11 11-3-7-11-10z"/>
      </g>
      <path stroke="#f3cc8b" stroke-width="3" d="M139 81v10m9-10v10m10-10v10m10-10v10m9-10v10m-61 21h86M0 130h420"/> `,
      nashville: `
      <path d="M0 149v-29h28V81h22v15h20V71h22v52h20V88h34v21h41V68h23v33h28V84h15v-9h21v29h22V66h23v37h26V86h22v28h22V94h15v28h16v27Z"/>
      <path fill="#203a31" d="M106 135V70h9V39l7 5 7 15h22l7-15 7-5v31h9v65zM0 151v-37l38-20 38 20v11h18v26z"/>
      <path stroke="#203a31" stroke-width="3" d="M118 45V10m44 35V10"/>
      <path stroke="#e4b675" stroke-width="3" d="M118 73v43m44-43v43m-35-49h26m-26 9h26m-26 9h26m-26 9h26M12 119v17m12-17v17m13-17v17m13-17v17m13-17v17"/>
      <path fill="none" stroke="#203a31" stroke-width="5" d="M174 135l43-29h63l43 29 31-24h34l32 24M85 136h335m-224 1v15m105-15v15m103-15v15"/>
      <path fill="none" stroke="#203a31" stroke-width="3" d="M217 107v28l31-28 32 28v-28l-32 28zm137 4v24l17-24 17 24v-24"/> `,
      'las-vegas': `
      <path d="M0 150v-34h36V85l33-11v55h66V82l22 7v30h19V64h45v31h12V78h31v37h19V99h28v33h75V89h33v36h11v25Z"/>
      <g stroke="#203a31" fill="none">
        <path stroke-width="5" d="M299 148l32-56 31 56"/>
        <circle cx="331" cy="92" r="48" stroke-width="3"/>
        ${Array.from({length:16},(_,i)=>`<g transform="rotate(${22.5*i} 331 92)"><path d="M331 92V44"/><circle cx="331" cy="44" r="3" fill="#203a31"/></g>`).join('')}
      </g>
      <path fill="#fff8dd" d="M86 0h18l-8 86h-2z"/>
      <path fill="#203a31" d="M6 150l89-69 62 58h51v-30h31v24h17l7-73-9-15h9l5-36 4 36h10l-10 15 7 73h33v12h58v-33h27v25h23v14H0Z"/>
      <path fill="#e4b675" d="M95 81l9 65h-8zm163-32h19l-2 5h-14zM181 71h6v32h-6zm12 0h6v32h-6zm12 0h6v32h-6z"/>`,
      'los-angeles': `
      <path fill="#8ba293" d="M0 111l60-30 37 11 53-26 33 9 37-18 73 41 51-15 76 30v38H0Z"/>
      <path d="M193 149v-29h28V79h22v27h12V59h8V47h7V36h15v11h7v12h6v69h9V75l28-7v38h15V90h28v39h42v21z"/>
      <path stroke="#e4b675" stroke-width="3" d="M266 62v61m11-61v61m11-61v61m26-41v20m10-22v22"/>
      <g fill="#203a31">
        <path d="M0 138q49-38 121-34t101 23q57 21 111-6t87 5v25H0Z"/>
        <path d="M76 111V91a14 14 0 0 1 28 0h8V80a24 24 0 0 1 48 0v11h8a14 14 0 0 1 28 0v29z"/>
        <path id="palm-${context}" d="M37 137Q48 94 38 59Q26 59 21 76Q17 61 31 55Q17 51 9 61Q13 46 31 51Q25 41 16 43Q31 34 39 50Q47 34 61 40Q48 44 45 51Q61 45 69 58Q55 51 45 56Q60 60 57 76Q52 64 43 60Q54 98 45 138Z"/>
        <use href="#palm-${context}" transform="translate(420 -7) scale(-1 1.1)"/>
      </g>
      <path stroke="#fff8dd" stroke-width="3" d="M76 92h120m-84-11h48M85 99h11m79 0h11m-63-1v7m9-7v7m9-7v7m9-7v7"/>`,
      chicago: `
      <path d="M9 150v-32h28V79h23v49h16V89h38v34h28V64h25v51h13V78h18v18h32V56h22v68h15V82h24v17h23V74h21v52h15V89h28v32h31v29Z"/>
      <path fill="#203a31" d="M99 144V80h11V48h13V28h26v38h13v36h9v42zm183 0 12-97h23l12 97zM0 151v-15h41v-18h45v14h107v-15h49v18h20v-17h24v17h65v-18h34v17h35v17Z"/>
      <path stroke="#203a31" stroke-width="3" d="M126 30V4m20 26V7m151 43V23m17 27V23"/>
      <path fill="none" stroke="#e4b675" stroke-width="2" d="M116 55v65m14-84v84m10-84v84m12-48v48m144-65 20 21h-22l24 23h-27l29 26m-5-70-20 21m22 0-25 23m28 0-30 26"/>
      <path stroke="#334d42" stroke-width="18" d="M204 137V84m24 53V84"/>
      <path stroke="#d9d1ac" stroke-width="2" stroke-dasharray="20 4" d="M194 89h44m-44 6h44m-44 6h44m-44 6h44m-44 6h44m-44 6h44m-44 6h44"/>
      <path fill="#fff3d6" d="M47 141h27v-38zm31 0h16l-16-30zM43 144h54l-7 8H50z"/>`,
      'new-york': `
      <path d="M0 151v-35h29V83h14v19h28V63h23v64h23V92h25V72h17v38h14V83q0-17 12-22v-8l4-17 4 17v8q12 5 12 22v35h13V93h26v58Z"/>
      <path fill="#203a31" d="M0 151v-21h62v-19h28V77h9V47h7V34h6V22h4V5h3v17h4v12h6v13h7v30h9v56h17v-15h37v15h31v18Z"/>
      <path stroke="#e4b675" stroke-width="3" fill="none" d="M107 54v59m10-70v70m10-59v59m51-33 11-10 11 10m-22 9 11-10 11 10m-22 9 11-10 11 10"/>
      <path fill="none" stroke="#203a31" stroke-width="3" d="M190 126Q246 115 261 71q61 108 122 0 16 40 37 46m-230 12h230m-151-46v46m12-28v28m12-17v17m14-10v10m15-6v6m15-10v10m14-17v17m12-28v28m12-46v46"/>
      <path fill="#203a31" fill-rule="evenodd" d="M245 151V80h4V68h24v12h4v71zm7-26h7V92l-3-7-4 7zm11 0h7V92l-4-7-3 7zm104 26V80h4V68h24v12h4v71zm7-26h7V92l-3-7-4 7zm11 0h7V92l-4-7-3 7z"/>`,
      houston: `
      <path d="M22 147v-22h22V94h22v35h13V66h34v72h13V48l31-12v91h16V74l19-23 18 23v44h12V26h12v-9h22v110h10V75l21-26 22 26v63h13V94h25v19h10V85h29v50h12v-27h22v39Z"/>
      <path fill="#e4b675" d="M86 74h3v47h-3zm8 0h3v47h-3zm8 0h3v47h-3zm33-18h3v54h-3zm9-3h3v57h-3zm87-18h3v76h-3zm8 0h3v76h-3zm8 0h3v76h-3zm27 46h27v3h-27zm0 10h27v3h-27zm0 10h27v3h-27z" opacity=".6"/>
      <path fill="#203a31" d="M5 151v-11h51v-18h39v15h23v-26h47v16h26v-18h30v28h43v-19h23v13h57v-10h39v20h40v10Z"/>
      <path fill="none" stroke="#c0c9a9" stroke-width="3" d="M8 146h412M69 146q58-65 116 0m2 0q58-65 116 0"/>`,
      'new-orleans': `
      <path d="M0 142v-25h35V96h34v36h22V90h22v32h39l13-15h146l20 18h27V97h20v29h42v20Z"/>
      <path fill="#203a31" d="M107 145v-34l20-15h48V82l4-9 9-37 9 37 4 9v12l23-24V52l6-9 7-37 7 37 6 9v18l23 24V82l4-9 9-37 9 37 4 9v14h34l21 15v34Z"/>
      <g fill="#f2d5a3"><path d="M181 84h14v52h-14zm98 0h14v52h-14zm-76 18 34-24 34 24v34h-68zm25-46h18v14h-18z"/>
      <circle cx="237" cy="62" r="5" fill="#294336"/>
      <path fill="#203a31" d="M211 137v-19a6 6 0 0 1 12 0v19zm19 0v-21a7 7 0 0 1 14 0v21zm21 0v-19a6 6 0 0 1 12 0v19zm-66-42h6v10h-6zm98 0h6v10h-6z"/>
      <path d="M123 114h44v3h-44zm0 11h44v3h-44zm185-11h32v3h-32zm0 11h32v3h-32z"/></g>
      <path fill="#203a31" d="M0 152v-13h420v13Z"/>
      <path stroke="#243c31" stroke-width="4" d="M84 146q-10-23-5-54m270 53q10-25 5-54"/>
      <path fill="#243c31" d="M78 94q-24-22-35 6 17-8 32-4-24 0-21 23 10-17 25-21 12 0 21 20 2-20-14-25 15-4 21 2-6-21-26-5 0-13-18-18zM355 94q-22-20-33 5 13-9 29-2-16 2-22 20 12-13 25-16 17 0 23 17-1-18-17-22 16-7 28 2-8-21-30-9l11-16q-15 2-14 21Z"/>`
    };
    return `<svg aria-hidden="true" class="skyline" viewBox="0 0 420 180" fill="#486456">
      <circle cx="${slug==='new-orleans'?146:320}" cy="83" r="57" fill="#dda45f"/>
      <path stroke="#fff8dd" fill="none" stroke-width="2.2" d="M42 61h86m184 9h92M20 75h54M280 83h66"/>
      <path fill="none" stroke="#506557" stroke-width="2" d="M35 32q8-2 12 6 5-8 13-6m8-10q6-2 10 4 3-6 10-4"/>
      ${towers[slug]}
      <path stroke="#7c9782" stroke-width="3" d="M24 158h244m17 0h108M80 166h80m22 0h145m-190 8h65"/>
    </svg>`;
  }
  $('guideLinks').innerHTML=[...cities].map(([id,g])=>`<a href="${base(id)}">
    <span><small>City guide</small>${g.title || g.city} <b>→</b></span>${skyline(id)}</a>`).join('');

  const fields = ['cuisine','price','experience'];
  const fieldLabels = ['All cuisines','All prices','All experiences'];
  const tags = (v,key) => key==='price' ? [v.dining?.price || 'unlisted'] : v.dining?.[key+'s'] || [];
  const choices = (g,key) => [...new Set(g.tables.flatMap(v=>tags(v,key)))].sort();
  let slug, city, tab, filters, pin, previous;
  const matches = () => city.tables.filter(v=>fields.every(k=>!filters[k] || tags(v,k).includes(filters[k])));
  const areas = new Map([...cities.values()].map(g=>[g.label,new Set([g.label,...g.places])]));
  const covers = (place,destination) => areas.get(place)?.has(destination) ?? place===destination;
  const events = () => liveEvents().filter(e=>covers(city.label,e.destination));
  const calendarCities = list => [...areas.keys()].filter(label=>list.some(e=>covers(label,e.destination)));
  function href(section,venue) {
    const query=new URLSearchParams();
    if (section!=='restaurants') query.set('view',section);
    if (section==='map' && venue) query.set('pin',venue);
    for(const k of fields) if(filters[k]) query.set(k,filters[k]);
    return base(slug)+(query.size?'?'+query:'');
  }
  function controls() {
    const menus=fields.map((key,i)=>`<select id="guide-${key}" data-filter="${key}" aria-label="Filter guide by ${key}">
      <option value="">${fieldLabels[i]}</option>${choices(city,key).map(val=>
        `<option value="${esc(val)}" ${filters[key]===val?'selected':''}>${esc(val==='unlisted'?'Price unlisted':val)}</option>`).join('')}</select>`).join('');
    return `<div class="guide-filters">${menus}<button id="guideReset">Reset</button></div>`;
  }

  function tableCard(v, onMap=false) {
    const note=v.guide_note;
    const chefsHere=people.get(v.id);
    const names=chefsHere.map(c=>`<a href="#chef/${esc(c.id)}">${esc(c.name)}</a>`).join(' &amp; ');
    // A shared award may be listed on both chefs. Credit its recipients once.
    const honors=new Map();
    for(const c of chefsHere) for(const a of c.awards||[]){
      const key=[a.year,a.award,a.source].join('|');
      if(!honors.has(key)) honors.set(key,{a,names:[]});
      honors.get(key).names.push(c.name);
    }
    const badges=awards(v)+[...honors.values()].map(({a,names})=>
      awards({awards:[{...a,award:names.length===chefsHere.length?a.award:names.join(' & ')+' · '+a.award}]})).join('');
    return `<article class="guide-table" data-table="${esc(v.id)}">
      <div><h2>${esc(v.name)}</h2><div class="guide-chefs">${names}</div>${dining.info(v,false,filters.experience)}
        ${badges?`<div class="guide-honors">${badges}</div>`:''}</div>
      <p>${note?esc(note.note)+' '+link(note.source,'Source'):''}</p>
      <div class="guide-address">${esc(v.location.address)}
        <div>${onMap?'':`<a href="${esc(href('map',v.id))}">Show on map</a>`} ${mapLink(v)} · ${link(v.source,'Website')}</div></div>
      ${diningActions(v)}
    </article>`;
  }
  function mapHTML(rows) {
    const v=rows.find(r=>r.id===pin)||rows[0];
    const {frame,url,accuracy}=restaurantMap.streetView(v);
    return `<div class="guide-map">
      <div><select aria-label="Show restaurant on map" id="guidePin">${rows.map((r,i)=>
        `<option value="${esc(r.id)}" ${r===v?'selected':''}>${i+1} · ${esc(r.name)}</option>`).join('')}</select>
        ${frame}<div class="guide-caption">${accuracy} · ${link(url,'Open map')}</div></div>
      ${tableCard(v,true)}</div>`;
  }
  function schedule(list) {
    if (!list.length) return `<p>No upcoming appearances listed yet.</p>
      <div class="guide-calendar"><a href="#events">Browse all destinations →</a></div>`;
    const flex=list.some(e=>e.date.length===10)?'':'&amp;flex=1';
    const cards=list.map(e=>`<article class="guide-event">
      <div class="guide-date">${e.date?dateLabel(e.date):'Flexible dates'}<small>${esc(e.kind)}</small></div>
      <div><h2>${esc(e.title)}</h2><p>${esc(e.location)}</p>
        <div class="guide-chefs">${e.chef_ids.map(id=>`<a href="#chef/${esc(id)}">${esc(chefs.get(id).name)}</a>`).join(' · ')}</div></div>
      <div class="guide-actions">${link(e.source,e.date?'Event details':'Check dates')}${trips.event(e)}</div>
    </article>`).join('');
    return `<div class="guide-calendar"><a href="#events?place=${encodeURIComponent(city.label)}${flex}">Open city calendar →</a></div>
      ${cards}`;
  }
  function draw() {
    const list=events(), rows=matches();
    const tabs=[['restaurants','Restaurants',rows.length],['map','Map',''],['events','Events',list.length]];
    $('guideTabs').innerHTML=tabs.map(([id,name,n])=>
      `<a href="${esc(href(id,pin))}" ${tab===id?'aria-current="page"':''}>${name} <span>${n}</span></a>`).join('');
    $('guideFilters').hidden=tab==='events';
    $('guideResults').innerHTML=tab==='events'?schedule(list):
      !rows.length?'<p class="guide-empty">No restaurants match. Try another filter or reset your choices.</p>':
      tab==='map'?mapHTML(rows):`<div class="guide-grid">${rows.map(v=>tableCard(v)).join('')}</div>`;
    $('guideCount').textContent=tab==='events'?'':rows.length+' of '+city.tables.length+' restaurants · Prices are estimates. Menus can change.';
    $('guideShare').hidden=true;
    $('shareGuide').setAttribute('aria-expanded','false');
  }

  function route() {
    const [path,search]=location.hash.split('?');
    slug=path.startsWith('#guide/')?path.slice(7):'';
    city=cities.get(slug);
    hub.dataset.cityGuide=city?slug:'';
    hub.hidden=!city;
    document.body.classList.toggle('on-guide',!!city);
    hub.replaceChildren();
    if(!city) return false;
    // Directory filters stay untouched while a visitor explores a city.
    $('directory').hidden=$('profile').hidden=$('eventsHub').hidden=true;
    document.body.classList.remove('on-profile','on-events','on-map');
    const query=new URLSearchParams(search);
    tab=['map','events'].includes(query.get('view'))?query.get('view'):'restaurants';
    filters={};
    for(const k of fields) if(choices(city,k).includes(query.get(k))) filters[k]=query.get(k);
    pin=matches().find(v=>v.id===query.get('pin'))?.id;
    document.title=(city.title || city.city)+' dining guide — Chef Hub';
    hub.innerHTML=`<div class="guide-top"><a href="#">← Directory</a>
      <select id="guideCity" aria-label="Choose city guide">${[...cities].map(([id,g])=>
        `<option value="${id}"${id===slug?' selected':''}>${g.title || g.city}</option>`).join('')}</select></div>
      <div class="guide-banner"><div><div class="guide-kicker">${stateNames[city.state] || city.state} · City guide</div>
      <h1>${city.title || city.city}</h1><p>${city.intro}</p></div>${skyline(slug,'banner')}</div>
      <div class="guide-tools"><div id="guideTabs" role="group" aria-label="City guide views"></div>
        <button id="shareGuide" aria-expanded="false" aria-controls="guideShare">Share guide ↗</button></div>
      <div id="guideShare" hidden></div><div id="guideFilters">${controls()}</div>
      <p id="guideCount" role="status"></p><div id="guideResults"></div>`;
    draw();
    return true;
  }
  function update() {
    history.replaceState(null,'',href(tab,pin));
    draw();
  }
  hub.onchange=e=>{
    const el=e.target;
    if(el.id==='guideCity') {location.hash=base(el.value);return}
    if(el.id==='guidePin') pin=el.value;
    else if(el.dataset.filter) {filters[el.dataset.filter]=el.value;pin=null}
    else return;
    update();
    if(el.id==='guidePin') $('guidePin').focus({preventScroll:true});
  };
  hub.onclick=async e=>{
    const chef=e.target.closest('a[href^="#chef/"]');
    if(chef) previous={hash:chef.hash,origin:location.hash,y:scrollY,
      index:[...hub.querySelectorAll('.guide-chefs a')].indexOf(chef)};
    if(e.target.id==='guideReset') {
      hub.querySelectorAll('select[data-filter]').forEach(s=>s.selectedIndex=0);
      filters={};pin=null;update();
    }
    if(e.target.id==='shareGuide') {
      const area=$('guideShare');
      area.hidden=!area.hidden;
      e.target.setAttribute('aria-expanded',String(!area.hidden));
      if(area.hidden) return;
      const local=location.protocol==='file:';
      const url=(local?'':location.origin+location.pathname)+href(tab,pin);
      area.innerHTML=local?'Preview only. Shareable web links will be available on the published site.':
        `<input readonly aria-label="Guide link" value="${esc(url)}"><span role="status">Copy this link to share your view.</span>`;
      if(!local){
        area.querySelector('input').select();
        try {await navigator.clipboard.writeText(url);area.querySelector('span').textContent='Guide link copied.'}
        catch {} // The selected field also works when clipboard permission is unavailable.
      }
    }
  };
  document.addEventListener('click',e=>{
    if(e.target.closest('a[href^="#chef/"]') && !hub.contains(e.target)) previous=null;
  },true);
  function restore() {
    if(previous?.origin===location.hash){
      hub.querySelectorAll('.guide-chefs a')[previous.index]?.focus({preventScroll:true});
      window.scrollTo(0,previous.y);
    }else window.scrollTo(0,0);
    previous=null;
  }
  return {route,restore,covers,calendarCities,returnRoute:id=>previous?.hash==='#chef/'+id?previous.origin:null,refreshEvents:draw};
})();
