// It's the Climb: shows the league's official documents.
// The text comes from the files in data/, which tools/build_data.py copies from League Documents.
// Nothing here is typed in by hand, and nothing here works anything out except the order of the rankings.
const Docs = (() => {
    'use strict';
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g,
        c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const loading = {};

    function load(name) {
        if (window.ITC_DATA && window.ITC_DATA[name]) return Promise.resolve(window.ITC_DATA[name]);
        if (!loading[name]) loading[name] = new Promise((resolve, reject) => {
            const fail = () => { delete loading[name]; reject(new Error('The ' + name + ' file did not load')); };
            const s = document.createElement('script');
            s.src = 'data/' + name + '.js';
            s.onload = () => (window.ITC_DATA && window.ITC_DATA[name] ? resolve(window.ITC_DATA[name]) : fail());
            s.onerror = fail;
            document.head.appendChild(s);
        });
        return loading[name];
    }
    const source = d => '<p class="small muted">Shown from the official file ' + esc(d.file) +
        ', copied to the site on ' + esc(d.copied) + '.</p>';
    const table = (rows, head) => '<div class="scroll"><table>' +
        (head ? '<thead><tr>' + head.map(c => '<th>' + esc(c) + '</th>').join('') + '</tr></thead>' : '') + '<tbody>' +
        rows.map(r => '<tr>' + r.map(c => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';

    // ----- Constitution -----
    function runs(r) {
        return r.map(x => {
            let t = esc(x[0]);
            const f = x[1] || '';
            if (f.indexOf('b') >= 0) t = '<b>' + t + '</b>';
            if (f.indexOf('i') >= 0) t = '<i>' + t + '</i>';
            if (f.indexOf('u') >= 0) t = '<u>' + t + '</u>';
            if (f.indexOf('s') >= 0) t = '<s>' + t + '</s>';
            return t;
        }).join('');
    }
    function block(b) {
        if (b.k === 'h') return '<h3 class="art" id="' + esc(b.id) + '">' + esc(b.x) + '</h3>';
        if (b.k === 's') return '<h4>' + esc(b.x) + '</h4>';
        if (b.k === 't') return table(b.rows);
        return '<div class="cl l' + Math.min(b.l || 0, 6) + '">' + (b.n ? '<span class="cn">' + esc(b.n) + '</span>' : '') +
            '<span class="ct">' + runs(b.r) + '</span></div>';
    }
    async function constitution() {
        const d = await load('constitution');
        return '<h2>Constitution, Revision ' + esc(d.revision) + '</h2><p class="muted">' + esc(d.dated) + '</p>' + source(d) +
            '<p class="csearch"><label for="cq"><b>Search the Constitution</b></label><br><input type="search" id="cq" autocomplete="off" ' +
            'placeholder="Type a word, such as keeper or relegation" oninput="Docs.find(this.value)"> <span id="cqn" class="small muted" aria-live="polite"></span></p>' +
            '<ul class="toc">' + d.blocks.filter(b => b.k === 'h').map(b => '<li><a href="#office/constitution/' + esc(b.id) + '">' +
            esc(b.x) + '</a></li>').join('') + '</ul><div class="doc">' + d.blocks.map(block).join('') + '</div>';
    }

    // Search: hides every line of the Constitution that does not contain the words typed, keeping each
    // matching line under its Article or Amendment heading. Nothing is reworded; clearing the box brings it all back.
    function find(q) {
        const doc = document.querySelector('.doc'), toc = document.querySelector('.toc'), note = document.getElementById('cqn');
        if (!doc || doc.classList.contains('log')) return;
        q = String(q || '').trim().toLowerCase();
        const kids = Array.from(doc.children);
        kids.forEach(el => el.classList.remove('hid', 'hit'));
        const on = q.length >= 2;
        if (toc) toc.classList.toggle('hid', on);
        if (!on) { if (note) note.textContent = ''; return; }
        let hits = 0, head = null, keep = false;
        const close = () => { if (head && !keep) head.classList.add('hid'); };
        kids.forEach(el => {
            if (el.tagName === 'H3') { close(); head = el; keep = el.textContent.toLowerCase().indexOf(q) >= 0; if (keep) hits++; return; }
            if (el.textContent.toLowerCase().indexOf(q) >= 0) { hits++; keep = true; el.classList.add('hit'); }
            else el.classList.add('hid');
        });
        close();
        if (note) note.textContent = hits ? hits + (hits === 1 ? ' place found' : ' places found') : 'Nothing found';
    }

    // ----- Change log (a small reader for the log's own plain format) -----
    const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
    function md(text) {
        let h = '', depth = 0, para = [];
        const flush = () => { if (para.length) { h += '<p>' + inline(para.join(' ')) + '</p>'; para = []; } };
        const lists = n => { while (depth < n) { h += '<ul>'; depth++; } while (depth > n) { h += '</ul>'; depth--; } };
        text.split(/\r?\n/).forEach(line => {
            let m;
            if (!line.trim()) { flush(); lists(0); }
            else if (/^-{3,}\s*$/.test(line)) { flush(); lists(0); h += '<hr>'; }
            else if ((m = /^(#{1,3}) (.*)$/.exec(line))) { flush(); lists(0); h += '<h' + (m[1].length + 1) + '>' + inline(m[2]) + '</h' + (m[1].length + 1) + '>'; }
            else if ((m = /^(\s*)- (.*)$/.exec(line))) { flush(); lists(Math.floor(m[1].length / 2) + 1); h += '<li>' + inline(m[2]) + '</li>'; }
            else if (depth) { h += ' ' + inline(line.trim()); }
            else para.push(line.trim());
        });
        flush(); lists(0);
        return h;
    }
    async function changelog() {
        const d = await load('changelog');
        return source(d) + '<div class="doc log">' + md(d.text) + '</div>';
    }

    // ----- Records and Dynasty Rankings (both from the Dynasty Rankings workbook) -----
    async function records() {
        const d = await load('rankings');
        const rows = d.sheets.Records;
        return '<h2>Records</h2>' + source(d) + table(rows.slice(1), rows[0]);
    }
    function standings(sheet) {
        const head = sheet[1];
        const rows = sheet.slice(2).filter(r => r[0]).map(r => ({ r, score: parseFloat(r[1]) }));
        rows.sort((a, b) => b.score - a.score);
        rows.forEach((x, i) => { x.rank = i && rows[i - 1].score === x.score ? rows[i - 1].rank : i + 1; });
        const col = start => head.findIndex(c => c.toLowerCase().indexOf(start) === 0);
        const pick = [['win %', 'Win %'], ['wins', 'Wins'], ['losses', 'Losses'], ['seasons in top', 'Seasons in Top Level'], ['record/bonus', 'Record / bonus']]
            .map(p => [col(p[0]), p[1]]).filter(p => p[0] >= 0);
        let h = '<p class="small muted">' + esc(sheet[0].filter(Boolean).join(' · ')) + '</p><div class="scroll"><table><thead><tr><th></th><th>' +
            esc(head[0]) + '</th><th class="num">Score</th>' + pick.map(p => '<th' + (p[1].indexOf('Record') ? ' class="num"' : '') + '>' + esc(p[1]) + '</th>').join('') +
            '</tr></thead><tbody>';
        rows.forEach(x => {
            h += '<tr><td class="rank">' + x.rank + '</td><td><b>' + esc(x.r[0]) + '</b></td><td class="num">' + x.score.toFixed(2) + '</td>' +
                pick.map(p => '<td' + (p[1].indexOf('Record') ? ' class="num"' : '') + '>' + esc(x.r[p[0]]) + '</td>').join('') + '</tr>';
        });
        h += '</tbody></table></div><details><summary>Every column from the workbook</summary>' + table(rows.map(x => x.r), head) + '</details>';
        return h;
    }
    async function rankings() {
        const d = await load('rankings');
        const S = d.sheets;
        return '<h2>Dynasty Rankings</h2>' + source(d) + standings(S.Rankings) +
            '<details><summary>How points are scored</summary>' + table(S.Scoring) + '</details>' +
            '<details><summary>Retired</summary>' + standings(S.Retired) + '</details>';
    }

    // Who is first in the Dynasty Rankings: the top score in the workbook, with anyone tied.
    async function leader() {
        const sheet = (await load('rankings')).sheets.Rankings;
        const rows = sheet.slice(2).filter(r => r[0]).map(r => ({ name: r[0], score: parseFloat(r[1]) })).filter(x => !isNaN(x.score));
        if (!rows.length) return null;
        const top = Math.max.apply(null, rows.map(x => x.score));
        return { names: rows.filter(x => x.score === top).map(x => x.name), score: top, note: sheet[0][0] || '' };
    }

    return { constitution, changelog, records, rankings, load, leader, find };
})();
