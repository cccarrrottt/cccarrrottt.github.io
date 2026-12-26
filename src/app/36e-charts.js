/* =========================================================================
   THE OWNER'S CHARTS
   Adding, renaming and taking off the list the charts beside the main one
   (POST /charts, the service's charts.js). A new chart is made by its first
   Save; one taken off the list keeps its file and history. */
function chartsSay(msg){
  const out = aboutCharts && aboutCharts.querySelector('.place-said');
  if(out) out.textContent = msg || '';
}
async function changeCharts(change){
  chartsSay('One moment…');
  let answer = null;
  try{
    answer = await siteRequest('/charts', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(change)});
  }catch(e){}
  if(answer && answer.res.ok){ await loadCharts(); return true; }
  chartsSay(answer && answer.body && answer.body.error ? answer.body.error : 'The write service could not change the list of charts.');
  return false;
}
function slugOf(title){
  return String(title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
}

function paintChartsEditing(list){
  if(!aboutCharts) return;
  aboutCharts.querySelectorAll('li').forEach(li=>{
    const slug = li.dataset.slug;
    if(!slug) return;
    const c = list.find(x=> x.slug === slug) || {title: ''};
    const rename = document.createElement('button');
    rename.type = 'button'; rename.className = 'editor-btn'; rename.textContent = 'Rename';
    rename.onclick = ()=>{
      const field = document.createElement('input');
      field.type = 'text'; field.maxLength = 120; field.value = c.title;
      field.setAttribute('aria-label', 'The chart\'s name');
      const keep = document.createElement('button');
      keep.type = 'button'; keep.className = 'editor-btn'; keep.textContent = 'Keep';
      keep.onclick = ()=> changeCharts({rename: {slug, title: field.value}});
      field.onkeydown = e=>{ if(e.key === 'Enter') keep.click(); };
      li.textContent = '';
      li.append(field, keep);
      field.focus();
    };
    const remove = document.createElement('button');
    remove.type = 'button'; remove.className = 'editor-btn'; remove.textContent = 'Take off the list';
    remove.title = 'Its file and its history stay where they are';
    remove.onclick = ()=>{
      if(remove.dataset.sure){ changeCharts({remove: slug}); return; }
      remove.dataset.sure = '1';
      remove.textContent = 'Take it off?';
    };
    li.append(' ', rename, ' ', remove);
  });
  const form = document.createElement('form');
  form.className = 'place-form';
  const title = document.createElement('input');
  title.type = 'text'; title.maxLength = 120; title.required = true;
  const slug = document.createElement('input');
  slug.type = 'text'; slug.maxLength = 40; slug.required = true; slug.pattern = '[a-z0-9]([a-z0-9-]*[a-z0-9])?';
  let slugTyped = false;
  title.oninput = ()=>{ if(!slugTyped) slug.value = slugOf(title.value); };
  slug.oninput = ()=>{ slugTyped = true; };
  const label = (words, field)=>{ const l = document.createElement('label'); l.append(words, field); return l; };
  form.append(label('A new chart\'s name', title), label('Its address, after ?c=', slug));
  const buttons = document.createElement('div');
  buttons.className = 'place-buttons';
  const add = document.createElement('button');
  add.type = 'submit'; add.className = 'editor-btn'; add.textContent = 'Add the chart';
  buttons.appendChild(add);
  form.onsubmit = async e=>{
    e.preventDefault();
    if(await changeCharts({add: {slug: slug.value.trim(), title: title.value}}))
      chartsSay('Added. Open it from the list; its first Save makes it.');
  };
  const said = document.createElement('p');
  said.className = 'place-said';
  said.setAttribute('role', 'status');
  form.appendChild(buttons);
  aboutCharts.append(form, said);
}
