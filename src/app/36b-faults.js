/* The list of faults readers' browsers met, painted for the owner at the
   top of About, and the words a refused Save is told in: moved from
   36-site-owner.js out of a reader's program (8.12). Lazy on the site. */
function paintFaults(list){
  aboutFaults.hidden = false;
  aboutFaults.textContent = '';
  const head = document.createElement('h3');
  head.textContent = list.length ? 'What broke in readers’ browsers' : 'Nothing has broken in readers’ browsers';
  if(list.length > 1){
    const all = document.createElement('button');
    all.type = 'button'; all.className = 'editor-btn';
    all.textContent = 'Clear all';
    all.title = 'Take every fault off the list';
    all.onclick = ()=> dropFaults({all: true});
    head.appendChild(all);
  }
  aboutFaults.appendChild(head);
  for(const f of list){
    const item = document.createElement('div');
    item.className = 'fault-item';
    const msg = document.createElement('div');
    msg.className = 'fault-msg';
    msg.textContent = f.message || f.kind || 'A fault with no message';
    const drop = document.createElement('button');
    drop.type = 'button'; drop.className = 'fault-drop';
    drop.textContent = '✕';
    drop.title = 'Dealt with: take it off the list';
    drop.setAttribute('aria-label', 'Take it off the list');
    drop.onclick = ()=> dropFaults({key: f.key});
    const meta = document.createElement('div');
    meta.className = 'fault-meta';
    const times = Number(f.count) || 1;
    const where = f.file ? `${String(f.file).split('/').pop()}:${f.line || 0}:${f.col || 0}` : '';
    meta.textContent = [times === 1 ? 'once' : `${times} times`,
      'last ' + String(f.last || '').slice(0, 10), browserOfUa(f.ua),
      f.version ? 'version ' + f.version : '', where].filter(Boolean).join(' · ');
    item.append(msg, drop, meta);
    if(f.stack){
      const more = document.createElement('details');
      const sum = document.createElement('summary');
      sum.textContent = 'Where it was thrown';
      const pre = document.createElement('pre');
      pre.textContent = f.stack;
      more.append(sum, pre);
      item.appendChild(more);
    }
    aboutFaults.appendChild(item);
  }
}
/* The browser and the system, from what the browser says it is: enough to
   tell "only on iPhones" from "everywhere", which is the question. */
function browserOfUa(ua){
  ua = String(ua || '');
  const b = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'a browser';
  const o = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows'
    : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return o ? `${b} on ${o}` : b;
}
function siteConflictWords(conflicts){
  if(!Array.isArray(conflicts) || !conflicts.length) return '';
  const names = conflicts.slice(0, 4).map(c=>{
    if(!c.item) return SITE_REGION_WORDS[c.region] || c.region;
    if(c.region === 'nodes'){
      const n = nodes.get(c.item);
      return '\u201c' + (n ? stripMarkup(n.label) : c.item).slice(0, 40) + '\u201d';
    }
    return '\u201c' + c.item + '\u201d';
  });
  return names.join(', ') + (conflicts.length > 4 ? ' and ' + (conflicts.length - 4) + ' more' : '');
}
