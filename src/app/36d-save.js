/* ---------------------------------------------------------------------
   Save: the button, and on the site the chart sent to the write service,
   or kept on this device until it can be. Taken out of 21-edit-model.js
   and 36-site-owner.js (the fourth review, 14.12), since a reader never
   saves anything and every reader downloaded it; on the site this is in
   the editor's file (LAZY_PARTS). What a reader's page asks of the outbox
   at load — whether a Save is kept (readOutbox, takeOutbox) — stays in
   36-site-owner.js, and so does what the save says (SITE_SIGN_IN_TO_SEND).
   ------------------------------------------------------------------ */
async function saveNow(){
  if(!isDirty()) return;
  setSaveState('busy', 'Saving...');
  saveBtn.disabled = true;
  try{
    if(ON_SITE) await saveToSite();
    else saveToBrowser();
  }catch(e){
    const code = e && e.code;
    /* Nothing in this page reloads, so saying it is about to was a
       message describing something that would never happen — and it wore
       the BUSY style, which reads as "in progress" rather than "your work
       is still unsaved". The reader is told what actually happened and
       what to do about it, and the Save button comes back enabled. */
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
    /* Say what actually went wrong. "Save failed: request failed" told the
       reader nothing they could act on, and a chart too big to send needs
       something taken out of it, which only naming it says. The code is
       named either way, so a report of one is diagnosable. */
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

/* Save, when the page is on the site. The chart goes as the file it is in
   the repository — the same text Export the contents writes — and the
   service reads it as JSON, merges it item by item with whatever the
   repository got since, and writes it back one item to a line. */
async function saveToSite(){
  if(!siteSession()) throw siteError('signed_out', 'you are not signed in.');
  /* A chart with no home yet — a fork's, before its first Save — is
     given one first: the place it would go is said, and another may be
     chosen (36c-place.js). Asked of the owner once; an editor's save goes
     where the owner keeps it. */
  if(siteBase === NO_CHART && !siteEditor && !sitePlaceChosen && !siteOffline()){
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
  /* An editor's save takes the chart's settings as the repository has
     them (worker/index.js), and the chart it answered with is on screen
     now, so what changed back has to be said, or it reads as lost. */
  /* Kept in another repository, the save is published by the service
     asking the site to run again (`published`); a token that may not run
     workflows saves all the same, and the site follows at its next
     publish. */
  setSaveState('ok', body && body.settingsKept
    ? 'Saved — but the chart’s settings are the owner’s, and stay as they were'
    : body && body.published === false
    ? 'Saved — the site could not be asked to publish it, and shows it the next time it is published'
    : 'Saved — the site shows it in a few minutes');
  clearTimeout(saveStateTimer);
  saveStateTimer = setTimeout(refreshSaveUI, body && body.settingsKept ? 9000 : 4000);
}

/* The pictures go beside the chart, as files of their own (see MEDIA_REF):
   the regions are sent with each embedded one replaced by its path, and
   the files with them, once. The page keeps drawing from the bytes it
   already holds; the next page to open reads the paths. */
function tookMedia(sent){
  Object.keys((sent && sent.files) || {}).forEach(ref=> mediaSent.add(ref));
}

/* The whole chart is kept, not what changed: a save is the chart whole, so a second Save with no connection simply replaces the first,
   and the base stays the chart both were made on top of. The chart itself
   is kept beside the file as the page holds it, so that the page can show it when it is
   opened again before the Save has gone — otherwise it would open on the
   chart it was built with and look as if the work had been lost. */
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
  /* Kept, not thrown away: the work is still the owner's, and Export takes
     it as a file. The service has already put together everything that
     did not collide; what is left is the owner's call. */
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
  /* A Save made while this one was on its way is a later chart, made on
     top of this one — it stays, on the new base. Unless this one was
     merged: then the later one has not seen what the merge brought in,
     and sent on the new base it would take that out again. It keeps the
     base it was made on, and is merged in its turn. */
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
/* A var, not a let: in a build with every part in one script, a Save
   kept on this device is sent by start-up's checkSiteOwner (part 36),
   before this part has run. */
var siteFlushing = null;
function flushOutbox(){
  if(!siteFlushing) siteFlushing = sendOutbox().finally(()=>{ siteFlushing = null; });
  return siteFlushing;
}
