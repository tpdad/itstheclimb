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
    // Every name and number below is the workbook's. Sleeper is used only to find a team's logo and where it plays now.
    const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
    async function teamIndex() {
        try {
            const lvs = await Promise.all(ITC.levels.map(Sleeper.level));
            return [].concat.apply([], lvs.map(lv => lv.teams.map(t => ({ t, lv }))));
        } catch (e) { return []; }
    }
    function findTeam(idx, name) {
        const n = norm(name);
        if (!n) return null;
        return idx.find(x => norm(x.t.name) === n) || idx.find(x => norm(x.t.name).indexOf(n) >= 0 || n.indexOf(norm(x.t.name)) >= 0) || null;
    }
    const crest = (m, big) => m && m.t.logo ? '<img class="logo' + (big ? ' big' : '') + '" src="' + esc(m.t.logo) + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">'
        : '<span class="logo' + (big ? ' big' : '') + '"></span>';
    const where = m => m ? '<span class="lvdot lv-' + m.lv.key + '"></span>' + esc(m.lv.name) : '';
    const TROPHY = '<svg viewBox="0 0 48 48" width="52" height="52" aria-hidden="true"><path d="M14 6h20v10c0 8-4 13-10 13S14 24 14 16Z" fill="#D9A766" stroke="#1B1B3A" stroke-width="3.5" stroke-linejoin="round"/><path d="M14 10H7c0 7 3 11 8 11M34 10h7c0 7-3 11-8 11" fill="none" stroke="#1B1B3A" stroke-width="3.5" stroke-linecap="round"/><path d="M24 29v7M15 42h18M18 36h12v6H18Z" fill="#7A4522" stroke="#1B1B3A" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 10v5c0 3 1 6 3 8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/></svg>';

    async function records() {
        const d = await load('rankings');
        const rows = d.sheets.Records, idx = await teamIndex();
        let h = '<h2>Records</h2>' + source(d) + '<div class="recs">';
        rows.slice(1).filter(r => r[0]).forEach(r => {
            const m = findTeam(idx, r[1]);
            const val = String(r[2] || ''), cut = val.indexOf(' (');
            h += '<div class="rec"><span class="rt">' + TROPHY + '</span><span class="rl">' + esc(r[0]) + '</span>' +
                (val ? '<b class="rv">' + esc(cut > 0 ? val.slice(0, cut) : val) + '</b>' : '') +
                (cut > 0 ? '<span class="rn">' + esc(val.slice(cut + 1).replace(/^\(|\)$/g, '')) + '</span>' : '') +
                '<span class="rh">' + crest(m) + (m ? '<a href="#team/' + m.lv.key + '/' + m.t.rosterId + '">' + esc(r[1]) + '</a>' : esc(r[1])) + '</span></div>';
        });
        return h + '</div><p class="small muted">A matched record is shared, and each holder keeps the full bonus.</p>';
    }
    function standings(sheet, idx, fancy) {
        const head = sheet[1];
        const rows = sheet.slice(2).filter(r => r[0]).map(r => ({ r, score: parseFloat(r[1]) }));
        rows.sort((a, b) => b.score - a.score);
        rows.forEach((x, i) => { x.rank = i && rows[i - 1].score === x.score ? rows[i - 1].rank : i + 1; });
        const col = start => head.findIndex(c => c.toLowerCase().indexOf(start) === 0);
        const C = { winp: col('win %'), w: col('wins'), l: col('losses'), seasons: col('seasons in top'), rec: col('record/bonus'),
            champ: col('championships'), second: col('second place'), third: col('third place') };
        const val = (x, c) => c >= 0 ? String(x.r[c] == null ? '' : x.r[c]).trim() : '';
        const tags = x => {
            const out = [];
            const n = (c, one, many) => { const v = parseInt(val(x, c), 10); if (v > 0) out.push(v === 1 ? one : v + ' ' + many); };
            n(C.champ, 'Champion', 'championships'); n(C.second, 'Runner-up', 'runner-up finishes'); n(C.third, 'Third place', 'third places');
            val(x, C.rec).split(',').map(t => t.trim()).filter(Boolean).forEach(t => out.push('Record: ' + t));
            return out.map(t => '<span class="tag' + (/^Champion|championships$/.test(t) ? ' gold' : '') + '">' + esc(t) + '</span>').join(' ');
        };
        const wl = x => (val(x, C.w) || '0') + '-' + (val(x, C.l) || '0');
        let h = '<p class="small muted">' + esc(sheet[0].filter(Boolean).join(' · ')) + '</p>';
        if (!fancy) {
            const pick = [[C.winp, 'Win %'], [C.w, 'Wins'], [C.l, 'Losses'], [C.seasons, 'Seasons in Top Level'], [C.rec, 'Record / bonus']].filter(p => p[0] >= 0);
            h += '<div class="scroll"><table><thead><tr><th></th><th>' + esc(head[0]) + '</th><th class="num">Score</th>' +
                pick.map(p => '<th' + (p[1].indexOf('Record') ? ' class="num"' : '') + '>' + esc(p[1]) + '</th>').join('') + '</tr></thead><tbody>';
            rows.forEach(x => {
                h += '<tr><td class="rank">' + x.rank + '</td><td><b>' + esc(x.r[0]) + '</b></td><td class="num">' + x.score.toFixed(2) + '</td>' +
                    pick.map(p => '<td' + (p[1].indexOf('Record') ? ' class="num"' : '') + '>' + esc(x.r[p[0]]) + '</td>').join('') + '</tr>';
            });
            return h + '</tbody></table></div>';
        }
        const top = Math.max.apply(null, rows.map(x => x.score).concat([1]));
        const link = (x, m) => m ? '<a href="#team/' + m.lv.key + '/' + m.t.rosterId + '">' + esc(x.r[0]) + '</a>' : esc(x.r[0]);
        // The first three, as cards. The leader's card wears the leader's colours.
        h += '<div class="podium">' + rows.filter(x => x.rank <= 3).slice(0, 3).map(x => {
            const m = findTeam(idx, x.r[0]);
            return '<div class="pod p' + x.rank + '"><span class="pr">' + x.rank + '</span>' + crest(m, true) + '<span class="pn">' + link(x, m) + '</span>' +
                '<b class="ps">' + x.score.toFixed(2) + '</b><span class="pm">' + esc(wl(x)) + (val(x, C.winp) ? ' · ' + esc(val(x, C.winp)) + '% wins' : '') +
                (val(x, C.seasons) ? ' · ' + esc(val(x, C.seasons)) + ' seasons up top' : '') + '</span><span class="pt">' + tags(x) + '</span></div>';
        }).join('') + '</div>';
        h += '<div class="scroll"><table class="dyn"><thead><tr><th></th><th>' + esc(head[0]) + '</th><th>Score</th><th class="num">W-L</th>' +
            '<th class="num opt">Win %</th><th class="num opt">Seasons</th><th class="opt">Honours</th></tr></thead><tbody>';
        rows.forEach(x => {
            const m = findTeam(idx, x.r[0]);
            h += '<tr' + (x.rank === 1 ? ' class="lead1"' : '') + '><td class="rank">' + x.rank + '</td><td><div class="team">' + crest(m) + '<span><b>' + link(x, m) +
                '</b><small class="muted wh">' + where(m) + '</small></span></div></td><td class="sc"><b>' + x.score.toFixed(2) + '</b><span class="bar"><i style="width:' +
                Math.max(0, Math.min(100, x.score / top * 100)).toFixed(1) + '%"></i></span></td><td class="num">' + esc(wl(x)) + '</td><td class="num opt">' +
                esc(val(x, C.winp)) + '</td><td class="num opt">' + esc(val(x, C.seasons)) + '</td><td class="opt">' + tags(x) + '</td></tr>';
        });
        return h + '</tbody></table></div><details><summary>Every column from the workbook</summary>' + table(rows.map(x => x.r), head) + '</details>';
    }
    // extra: anything the page wants shown straight after the official standings (the in-season number).
    async function rankings(extra) {
        const d = await load('rankings');
        const S = d.sheets, idx = await teamIndex();
        return '<h2>Dynasty Rankings</h2>' + source(d) + standings(S.Rankings, idx, true) + (extra || '') +
            '<details><summary>How points are scored</summary>' + table(S.Scoring) + '</details>' +
            '<details><summary>Retired</summary>' + standings(S.Retired, [], false) + '</details>';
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
