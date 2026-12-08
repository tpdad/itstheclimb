// It's the Climb: posts the weekly write-up to the league site.
//   ITC_DUET_PHRASE="the key phrase"  node post.js post.json
// The key phrase is read from the environment only. Never write it into a file or into the post.
'use strict';
const fs = require('fs');
const ROOT = 'projects/itc-league/databases/(default)/documents';
const API = 'https://firestore.googleapis.com/v1/';
(async () => {
    const file = process.argv[2], phrase = process.env.ITC_DUET_PHRASE;
    if (!file) throw new Error('Give the post file:  node post.js post.json');
    if (!phrase) throw new Error('Set ITC_DUET_PHRASE to the key phrase the commissioner gave you.');
    const post = JSON.parse(fs.readFileSync(file, 'utf8'));
    const problems = [];
    const int = v => typeof v === 'number' && Math.floor(v) === v;
    if (post.v !== 1) problems.push('"v" must be 1');
    if (!int(post.season) || post.season < 2023) problems.push('"season" must be a whole number such as 2026');
    if (!int(post.week) || post.week < 0 || post.week > 18) problems.push('"week" must be a whole number from 0 to 18');
    if (typeof post.title !== 'string' || !post.title.trim() || post.title.length > 120) problems.push('"title" must be text of 120 characters or fewer');
    if (!Array.isArray(post.sections) || !post.sections.length || post.sections.length > 30) problems.push('"sections" must hold 1 to 30 sections');
    (post.sections || []).forEach((s, i) => {
        const at = 'section ' + (i + 1) + ': ';
        if (!s || ['text', 'table', 'list'].indexOf(s.kind) < 0) { problems.push(at + '"kind" must be text, table or list'); return; }
        if (s.heading && String(s.heading).length > 120) problems.push(at + 'heading is longer than 120 characters');
        if (s.kind === 'text' && (typeof s.body !== 'string' || !s.body.trim() || s.body.length > 8000)) problems.push(at + '"body" must be text of 8000 characters or fewer');
        if (s.kind === 'list' && (!Array.isArray(s.items) || !s.items.length || s.items.length > 60 || s.items.some(x => String(x).length > 600))) problems.push(at + '"items" must hold 1 to 60 lines of 600 characters or fewer');
        if (s.kind === 'table') {
            if (!Array.isArray(s.columns) || !s.columns.length || s.columns.length > 10) problems.push(at + '"columns" must hold 1 to 10 names');
            if (!Array.isArray(s.rows) || !s.rows.length || s.rows.length > 80) problems.push(at + '"rows" must hold 1 to 80 rows');
            else if (s.rows.some(r => !Array.isArray(r) || r.length !== (s.columns || []).length)) problems.push(at + 'every row needs one value per column');
        }
    });
    const text = JSON.stringify(post);
    if (text.length > 190000) problems.push('the post is too long');
    if (text.indexOf(phrase) >= 0) problems.push('the key phrase appears inside the post. Remove it.');
    if (problems.length) { console.error('NOT POSTED. Fix these first:\n - ' + problems.join('\n - ')); process.exit(1); }
    const id = post.season + '-' + post.week;
    const body = { writes: [
        { update: { name: ROOT + '/gate/duet', fields: { k: { stringValue: phrase } } }, updateTransforms: [{ fieldPath: 't', setToServerValue: 'REQUEST_TIME' }] },
        { update: { name: ROOT + '/feed/' + id, fields: { post: { stringValue: text } } } }
    ] };
    const res = await fetch(API + ROOT + ':commit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (res.status === 403) { console.error('NOT POSTED. The database refused it (403). The key phrase is wrong, or Duet\'s phrase has not been set up yet.'); process.exit(1); }
    if (!res.ok) { console.error('NOT POSTED. The database answered ' + res.status + '.'); process.exit(1); }
    const back = await fetch(API + ROOT + '/feed/' + id);
    console.log('Posted as feed/' + id + '. Read back: ' + back.status + '. It shows on https://tpdad.github.io/itstheclimb/#week within about five minutes.');
})().catch(e => { console.error('NOT POSTED. ' + e.message); process.exit(1); });
