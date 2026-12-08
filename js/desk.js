// It's the Climb: the Office of the Commissioner's desk. Posts a message to the league database.
// No key phrase (commissioner, 2026-12-08). The database accepts a message only if it is named for the time
// it was posted, holds nothing but the post, and opens and closes with the Office's fixed marks, which this page adds.
const Desk = (() => {
    'use strict';
    const root = 'projects/' + ITC.feed.project + '/databases/(default)/documents';
    const MARK = { office: 'Office of the Commissioner', signed: 'The League Clerk' };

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
    // The text that is stored: the opening mark first, the closing mark last, no spacing.
    function wire(post) {
        const o = { office: MARK.office };
        Object.keys(post).forEach(k => { if (k !== 'office' && k !== 'signed') o[k] = post[k]; });
        o.signed = MARK.signed;
        return JSON.stringify(o);
    }
    const newId = d => 'm' + (d || new Date()).toISOString().replace(/[^0-9]/g, '').slice(0, 14);

    function start() {
        const $ = id => document.getElementById(id);
        const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        const say = (t, bad) => { $('status').textContent = t; $('status').style.color = bad ? '#B42318' : ''; };
        let ready = null;
        const changed = () => { ready = null; $('post').disabled = true; };
        $('title').oninput = changed; $('body').oninput = changed;
        $('preview').onclick = () => {
            const p = toPost($('title').value, $('body').value);
            if (!p.title || !p.sections.length) { say('Add a title and a message first.', true); return; }
            $('shown').innerHTML = '<article class="msg"><h3>' + esc(p.title) + '</h3>' + p.sections.map(s => s.kind === 'list'
                ? '<ul>' + s.items.map(i => '<li>' + esc(i) + '</li>').join('') + '</ul>'
                : s.body.split('\n\n').map(x => '<p>' + esc(x) + '</p>').join('')).join('') +
                '<p class="signed">The League Clerk<br><span class="small muted">Office of the Commissioner</span></p></article>';
            ready = p; $('post').disabled = false; say('This is how it will read. Post it when you are happy.');
        };
        $('post').onclick = async () => {
            if (!ready) return;
            $('post').disabled = true; say('Posting…');
            try {
                const res = await fetch('https://firestore.googleapis.com/v1/' + root + '/' + ITC.feed.updates + '/' + newId(), { method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { post: { stringValue: wire(ready) } } }) });
                if (res.ok) { say('Posted. It shows on the site within about five minutes.'); ready = null; }
                else { say('The database answered ' + res.status + '. Nothing was posted. Tell the Clerk.', true); $('post').disabled = false; }
            } catch (e) { say('Could not reach the database. Nothing was posted.', true); $('post').disabled = false; }
        };
    }
    if (typeof document !== 'undefined' && document.getElementById('post')) start();
    return { toPost, wire, newId, MARK };
})();
