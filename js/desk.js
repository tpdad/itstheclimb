// It's the Climb: the commissioner's desk. Posts a message to the league database.
// A message is accepted only when the key phrase sent with it matches the fingerprint in the
// database rules. The phrase goes in a locked note that nobody can read. To save typing, this browser
// remembers the phrase once it has worked (commissioner, 2026-12-07: a league site does not need more than that).
const Desk = (() => {
    'use strict';
    const root = 'projects/' + ITC.feed.project + '/databases/(default)/documents';
    const where = { folder: ITC.feed.updates, gate: 'gate', who: 'commish' };

    // Plain text in, a message in the site's format out.
    function toPost(title, body) {
        const sections = [];
        String(body).replace(/\r/g, '').split(/\n\s*\n/).forEach(chunk => {
            const lines = chunk.split('\n').map(l => l.trim()).filter(Boolean);
            if (!lines.length) return;
            if (lines.every(l => /^- /.test(l))) { sections.push({ kind: 'list', items: lines.map(l => l.slice(2).trim()) }); return; }
            const last = sections[sections.length - 1];
            if (last && last.kind === 'text') last.body += '\n\n' + lines.join(' ');
            else sections.push({ kind: 'text', body: lines.join(' ') });
        });
        return { v: 1, update: true, title: String(title).trim(), sections };
    }
    function commitBody(w, id, phrase, post) {
        return { writes: [
            { update: { name: root + '/' + w.gate + '/' + w.who, fields: { k: { stringValue: phrase } } },
              updateTransforms: [{ fieldPath: 't', setToServerValue: 'REQUEST_TIME' }] },
            { update: { name: root + '/' + w.folder + '/' + id, fields: { post: { stringValue: JSON.stringify(post) } } } }
        ] };
    }
    async function fingerprint(s) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
        return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    function newPhrase() {
        const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
        return Array.from(crypto.getRandomValues(new Uint8Array(20)), b => abc[b % abc.length]).join('').replace(/(.{5})(?=.)/g, '$1-');
    }

    function start() {
        const $ = id => document.getElementById(id);
        const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        const say = (t, bad) => { $('status').textContent = t; $('status').style.color = bad ? '#B42318' : ''; };
        let ready = null;
        const KEEP = 'itc:desk:' + where.who;
        const kept = () => { try { return localStorage.getItem(KEEP) || ''; } catch (e) { return ''; } };
        const keep = v => { try { localStorage.setItem(KEEP, v); } catch (e) { /* ignore */ } };
        const showKept = () => { if (kept()) { $('phrase').placeholder = 'Saved in this browser. Leave empty.'; } };
        showKept();
        const changed = () => { ready = null; $('post').disabled = true; };
        $('title').oninput = changed; $('body').oninput = changed;
        $('preview').onclick = () => {
            const p = toPost($('title').value, $('body').value);
            if (!p.title || !p.sections.length) { say('Add a title and a message first.', true); return; }
            $('shown').innerHTML = '<article class="msg"><h3>' + esc(p.title) + '</h3>' + p.sections.map(s => s.kind === 'list'
                ? '<ul>' + s.items.map(i => '<li>' + esc(i) + '</li>').join('') + '</ul>'
                : s.body.split('\n\n').map(x => '<p>' + esc(x) + '</p>').join('')).join('') + '</article>';
            ready = p; $('post').disabled = false; say('This is how it will read. Post it when you are happy.');
        };
        $('post').onclick = async () => {
            if (!ready) return;
            const typed = $('phrase').value;
            const phrase = typed || kept();
            if (!phrase) { say('Type your key phrase, or set one up below.', true); return; }
            $('post').disabled = true; say('Posting…');
            try {
                const id = 'm' + new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 14);
                const res = await fetch('https://firestore.googleapis.com/v1/' + root + ':commit', { method: 'POST',
                    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(commitBody(where, id, phrase, ready)) });
                if (res.ok) { say('Posted. It shows on the site within about five minutes.'); if (typed) keep(typed); $('phrase').value = ''; showKept(); ready = null; }
                else if (res.status === 403) { say(typed ? 'Not accepted. Check the key phrase.' : 'Not accepted with the phrase saved in this browser. Type the phrase.', true); $('post').disabled = false; }
                else { say('The database answered ' + res.status + '. Nothing was posted.', true); $('post').disabled = false; }
            } catch (e) { say('Could not reach the database. Nothing was posted.', true); $('post').disabled = false; }
        };
        // One-time setup. Makes a random phrase on this computer and stores only its fingerprint in the
        // database, where nobody can read it back. The phrase is shown once; the commissioner's own is also kept in this browser.
        const setup = async (who, box) => {
            const out = $(box);
            out.textContent = 'Working\u2026';
            try {
                const phrase = newPhrase();
                const res = await fetch('https://firestore.googleapis.com/v1/' + root + '/keys?documentId=' + who, { method: 'POST',
                    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { h: { stringValue: await fingerprint(phrase) } } }) });
                if (res.ok) {
                    const mine = who === where.who;
                    if (mine) { keep(phrase); showKept(); }
                    out.innerHTML = '<b>' + (mine ? 'Done. This browser will remember it, so you can post without typing it. Keep a copy for other computers; it is shown only this once.'
                        : 'Save this phrase now. It is shown only this once.') + '</b><br><input type="text" readonly value="' + esc(phrase) +
                        '" onfocus="this.select()" style="margin-top: 6px">';
                } else if (res.status === 409) out.textContent = 'This one is already set up. If the phrase is lost, ask the Clerk to reset it.';
                else out.textContent = 'The database is not ready for this yet (it answered ' + res.status + '). Tell the Clerk.';
            } catch (e) { out.textContent = 'Could not reach the database. Nothing was set up.'; }
        };
        $('setup-me').onclick = () => setup('commish', 'out-me');
        $('setup-duet').onclick = () => setup('duet', 'out-duet');
    }
    if (typeof document !== 'undefined' && document.getElementById('post')) start();
    return { toPost, commitBody, fingerprint, newPhrase, where };
})();
