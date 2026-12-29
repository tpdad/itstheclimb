// It's the Climb: the offseason record book (league database). Entries are only ever added, never changed or erased:
// the newest entry counts and the older ones stay as history. No keys. The database stamps the time itself.
//   offseason/<season>/drops/<id>   what a team has named for its drops
//   offseason/<season>/draft/<id>   everything that happens in the dispersal draft
const Ledger = (() => {
    'use strict';
    const MARK = { office: 'Office of the Commissioner', signed: 'The League Clerk' };
    const root = () => 'projects/' + ITC.feed.project + '/databases/(default)/documents';
    const url = 'https://firestore.googleapis.com/v1/';
    // Times come back with a varying number of digits after the point; make them comparable as text.
    const stamp = t => { const m = /^(.*?)(?:\.(\d+))?Z$/.exec(String(t)); return m ? m[1] + '.' + ((m[2] || '') + '000000000').slice(0, 9) + 'Z' : ''; };
    const newId = () => { const a = new Uint8Array(20); crypto.getRandomValues(a); return Array.from(a, x => 'abcdefghijklmnopqrstuvwxyz0123456789'[x % 36]).join(''); };
    const isOffice = p => !!p && p.office === MARK.office && p.signed === MARK.signed;
    const order = (a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

    function refused(status) {
        const e = new Error(status === 403 ? 'The league database is not open for this yet. Tell the commissioner.' : 'The league database answered ' + status + '.');
        e.status = status;
        return e;
    }

    function open(season, box) {
        const seen = {};
        let rows = [], last = '';
        async function refresh() {
            const q = { from: [{ collectionId: box }], orderBy: [{ field: { fieldPath: 'at' }, direction: 'ASCENDING' }], limit: 1000 };
            if (last) q.where = { fieldFilter: { field: { fieldPath: 'at' }, op: 'GREATER_THAN',
                value: { timestampValue: new Date(Date.parse(last.slice(0, 19) + 'Z') - 15000).toISOString() } } };   // a small look back, in case two arrive together
            const res = await fetch(url + root() + '/offseason/' + season + ':runQuery', { method: 'POST',
                headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ structuredQuery: q }) });
            if (!res.ok) throw refused(res.status);
            let fresh = 0;
            (await res.json()).forEach(r => {
                const d = r.document, f = d && d.fields;
                if (!f || !f.post || !f.at || seen[d.name]) return;
                seen[d.name] = true;
                let p; try { p = JSON.parse(f.post.stringValue); } catch (e) { return; }
                if (!p || typeof p !== 'object') return;
                rows.push({ id: d.name.split('/').pop(), at: stamp(f.at.timestampValue), post: p });
                fresh++;
            });
            rows.sort(order);
            if (rows.length) last = rows[rows.length - 1].at;
            return fresh;
        }
        async function add(post) {
            const name = root() + '/offseason/' + season + '/' + box + '/' + newId();
            const res = await fetch(url + root() + ':commit', { method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ writes: [{ update: { name, fields: { post: { stringValue: JSON.stringify(post) } } },
                    updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }], currentDocument: { exists: false } }] }) });
            if (!res.ok) throw refused(res.status);
            await refresh();
        }
        return { refresh, add, rows: () => rows };
    }

    // The same thing kept only on this page, for the practice draft. Nothing is sent anywhere.
    function local() {
        let rows = [], n = 0;
        return {
            refresh: async () => 0, rows: () => rows,
            add: async post => { n++; rows = rows.concat({ id: 'x' + String(n).padStart(6, '0'), at: new Date().toISOString().replace('Z', '') + '~' + String(n).padStart(6, '0'), post: JSON.parse(JSON.stringify(post)) }); }
        };
    }
    const office = p => { const o = { office: MARK.office }; Object.keys(p).forEach(k => { if (k !== 'office' && k !== 'signed') o[k] = p[k]; }); o.signed = MARK.signed; return o; };
    return { open, local, office, isOffice, stamp, MARK };
})();
