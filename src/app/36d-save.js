/* Save: the button, and on the site the chart sent to the write service or kept
   on this device until it can be. Editor only, lazy on the site. */
async function saveNow(){
  if(!isDirty()) return;
  setSaveState('busy', 'Saving...');
  saveBtn.disabled = true;
  try{
    if(ON_SITE) await saveToSite();
    else saveToBrowser();
  }catch(e){
    const code = e && e.code;
    /* The reader is told what actually happened. */
    if(code==='conflict'){
      /* On the site the service merges what it can (worker/index.js); a
         refusal there means both saves changed the same thing, and says
         which. */
      const what = siteConflictWords(e.conflicts);
      setSaveState('err', what
        ? `A newer save changed ${what} too \u2014 export your copy, then reload and make your change again`
        : 'The repository has a newer chart than this page — export your copy, then reload once the site has caught up');
    }
    /* The one refusal that is fixed without losing anything: signing in
       again happens in a popup, so the edit is still here to save. */
    else if(code === 'signed_out'){
      siteOwner = null;
      siteEditor = false;
      updateOwnerBtn();
      setSaveState('err', 'Your sign-in has expired — press Sign in, then Save again');
    }
    /* A chart with no home yet: the place is being chosen in About, and
       Save there sends it. Nothing went wrong. */
    else if(code === 'no_place'){
      setSaveState('ok', 'Choose where the chart is kept, then Save');
    }
    else if(isReadOnlyError(e)){
      markReadOnly();
      setSaveState('err', 'This chart is read-only for you');
    }
    /* Say what went wrong, naming the heaviest part when the chart is too big,
       and the code either way. */
    else if(code === 'too_large'){
      setSaveState('err', 'Too large to save — ' + heaviestPartOfChart() +
                          ' Export keeps the whole thing as a file.');
    }
    else {
      setSaveState('err', 'Save failed' + (code ? ` (${code})` : '') + ': ' +
                          (e && e.message ? e.message : 'unknown error'));
    }
    saveBtn.disabled = false;
  }
}

/* Save on the site: the chart goes as the repository's file; the service merges
   it with anything newer and commits it. */
async function saveToSite(){
  if(!siteSession()) throw siteError('signed_out', 'you are not signed in.');
  /* A chart with no home yet (a fork's) is given one first (36c-place.js); an
     editor's save goes where the owner keeps it, and another chart of the
     owner's is kept where its list says. */
  if(siteBase === NO_CHART && !siteEditor && !sitePlaceChosen && !CHART_SLUG && !siteOffline()){
    openPlaceChooser(true);
    throw siteError('no_place', 'choose where the chart is kept.');
  }
  const chart = chartFileText();
  if(siteOffline()) return keepForLater(chart);
  let answer, sent;
  try{
    sent = siteTakesMedia ? await liftMedia({chart}) : {parts: {chart}, files: {}};
    answer = await siteRequest('/save', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({base: siteBase, chart: sent.parts.chart, media: sent.files})
    });
  }catch(e){
    return keepForLater(chart);
  }
  const {res, body} = answer;
  if(res.status === 401){ forgetSiteSession(); throw siteError('signed_out', 'your sign-in has expired.'); }
  if(res.status === 403) throw siteError('not_writer', 'this account may not edit the chart.');
  if(res.status === 409) throw siteError('conflict', 'the repository has a newer chart.', body);
  if(res.status === 413) throw siteError('too_large', 'the chart is too large to send.');
  if(!res.ok) throw siteError('site_' + res.status, (body && body.error) || 'the save service refused the save.');
  if(body && body.over) siteSavedOver.add(body.over);
  if(body && body.sha) siteBase = body.sha;
  tookMedia(sent);
  /* Made on an older chart and merged with what the repository got since:
     what this page shows is half of it until it takes the rest. */
  if(body && body.merged && typeof body.chart === 'string') takeMergedChart(body.chart, sent.uris);
  /* This save carried everything a kept one did, and more. */
  if(sitePending){ await dropOutbox(); sitePending = false; }
  savedParts = snapshotParts();
  saveBtn.textContent = 'Saved';
  /* An editor's save keeps the repository's settings, so what changed back is
     said. */
  /* Kept in another repository, the service asks the site to publish
     (`published`); without that right the save still lands. */
  setSaveState('ok', body && body.settingsKept
    ? 'Saved — but the chart’s settings are the owner’s, and stay as they were'
    : body && body.published === false
    ? 'Saved — the site could not be asked to publish it, and shows it the next time it is published'
    : 'Saved — the site shows it in a few minutes');
  clearTimeout(saveStateTimer);
  saveStateTimer = setTimeout(refreshSaveUI, body && body.settingsKept ? 9000 : 4000);
}

/* Pictures go beside the chart as files (MEDIA_REF): the chart names their
   paths and sends them once. */
function tookMedia(sent){
  Object.keys((sent && sent.files) || {}).forEach(ref=> mediaSent.add(ref));
}

/* The whole chart is kept offline, so a second offline Save replaces the first
   on the same base. */
async function keepForLater(chart){
  const kept = await putOutbox({at: Date.now(), base: siteBase, chart, data: chartData()});
  if(!kept) throw siteError('offline', 'could not reach the save service, and this browser would not keep the chart either. Export it to keep it.');
  sitePending = true;
  savedParts = snapshotParts();
  refreshSaveUI();
}

async function sendOutbox(){
  const kept = await readOutbox();
  const chart = keptChart(kept);
  if(!chart){ sitePending = false; refreshSaveUI(); return true; }
  if(!siteSession()){ setSaveState('err', SITE_SIGN_IN_TO_SEND); return false; }
  if(siteOffline()) return false;
  let answer, sent;
  try{
    sent = siteTakesMedia ? await liftMedia({chart}) : {parts: {chart}, files: {}};
    answer = await siteRequest('/save', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({base: kept.base, chart: sent.parts.chart, media: sent.files})
    });
  }catch(e){ return false; }
  const {res, body} = answer;
  if(res.status === 401){ forgetSiteSession(); setSaveState('err', SITE_SIGN_IN_TO_SEND); return false; }
  /* A conflict keeps the work: the service merged what it could, the rest is
     the owner's call. */
  if(res.status === 409){
    const what = siteConflictWords(body && body.conflicts);
    setSaveState('err', what
      ? `The changes on this device and a newer save both changed ${what}. They are kept here \u2014 Export takes them as a file.`
      : 'The repository has a newer chart than the one the changes on this device were made on. They are kept here \u2014 Export takes them as a file.');
    return false;
  }
  if(!res.ok) return false;
  if(body && body.over) siteSavedOver.add(body.over);
  tookMedia(sent);
  /* A Save made while this one was on its way stays, on the new base — unless
     this one was merged, when sending it would undo the merge. */
  const now = await readOutbox();
  const later = !!(now && now.at !== kept.at);
  if(body && body.merged){
    if(!later && !isDirty()){
      if(body.sha) siteBase = body.sha;
      if(typeof body.chart === 'string') takeMergedChart(body.chart, sent.uris);
    }
  } else if(body && body.sha) siteBase = body.sha;
  if(later){ if(!(body && body.merged)) await putOutbox(Object.assign({}, now, {base: siteBase})); }
  else { await dropOutbox(); sitePending = false; }
  if(!isDirty() && !sitePending){
    setSaveState('ok', 'Sent to the site \u2014 it shows there in a few minutes');
    clearTimeout(saveStateTimer);
    saveStateTimer = setTimeout(refreshSaveUI, 4000);
  } else refreshSaveUI();
  return true;
}

/* Sent one at a time; a second call while one is on its way waits for it. */
/* var: a kept Save is sent from start-up (checkSiteOwner) before this part
   runs. */
var siteFlushing = null;
function flushOutbox(){
  if(!siteFlushing) siteFlushing = sendOutbox().finally(()=>{ siteFlushing = null; });
  return siteFlushing;
}
