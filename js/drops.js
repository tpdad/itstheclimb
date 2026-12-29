// It's the Climb: "Set your drops" and "Dispersal pool" pages. The sums are in dropmath.js; the entries are kept by ledger.js.
const Drops = (() => {
    'use strict';
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const cfg = () => ITC.offseason, M = DropMath;
    const ORD = { 1: '1st', 2: '2nd', 3: '3rd' };
    const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
    const down = r => cfg().relegated.indexOf(+r) >= 0;
    const back = '<p><a href="#offseason">&larr; Offseason</a></p>';
    const when = at => { const t = Date.parse(at.slice(0, 19) + 'Z'); return isNaN(t) ? '' : new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); };
    const pickName = p => p.season + ' ' + ORD[p.round];
    const chip = (rid, name) => '<span class="tchip tm-' + rid + '">' + esc(name) + '</span>';

    // ----- who are you: a team and its owner's Sleeper username, remembered in this browser -----
    const Me = {
        get() { try { return JSON.parse(localStorage.getItem('itc:me') || 'null') || {}; } catch (e) { return {}; } },
        set(v) { try { localStorage.setItem('itc:me', JSON.stringify(v)); } catch (e) { /* storage off: typed again next time */ } },
        form(options, chosen, user) {
            return '<div class="who"><label>Your team<select id="me-team"><option value="">Pick your team</option>' + options.map(o => '<option value="' + esc(o.value) + '"' +
                (String(o.value) === String(chosen) ? ' selected' : '') + '>' + esc(o.name) + '</option>').join('') + '</select></label>' +
                '<label>Confirmation step: your Sleeper username<input type="text" id="me-user" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="40" value="' + esc(user || '') + '"></label>' +
                '<button type="button" class="btn" id="me-go">Continue</button></div><p class="small bad" id="me-say" role="status"></p>' +
                '<p class="small muted">This runs on the honor system. The username is not a password. Every entry is kept with the team, the name typed and the time.</p>';
        },
        wire(options, done) {
            const go = () => {
                const o = options.find(x => String(x.value) === document.getElementById('me-team').value), u = document.getElementById('me-user').value.trim();
                const say = t => { document.getElementById('me-say').textContent = t; };
                if (!o) return say('Pick your team first.');
                if (!u) return say('Type your Sleeper username.');
                if (o.user && o.user.toLowerCase() !== u.toLowerCase()) return say('That is not the Sleeper username for ' + o.name + '. Check the spelling.');
                done(o, u);
            };
            document.getElementById('me-go').onclick = go;
            document.getElementById('me-user').onkeydown = e => { if (e.key === 'Enter') go(); };
        }
    };

    // ----- everything these pages need -----
    let book = null;
    const drops = () => book || (book = Ledger.open(cfg().season, 'drops'));
    async function load(names) {
        const top = ITC.levels.find(l => l.key === 'top');
        const [d, lv, traded, info] = await Promise.all([Docs.load('droplist'), Sleeper.level(top), Sleeper.tradedPicks(top.id), names ? Sleeper.players() : {}]);
        let trouble = '';
        try { await drops().refresh(); } catch (e) { trouble = e.message; }
        const owners = {}, rosters = {};
        lv.teams.forEach(t => { owners[t.rosterId] = t.owner; rosters[t.rosterId] = t.players.map(String); });
        const saved = M.latest(drops().rows(), owners);
        return { d, lv, traded, info, trouble, owners, rosters, saved, name: r => (lv.byRoster[r] || { name: 'Team ' + r }).name, look: id => info[id] };
    }
    const poolOf = x => M.pool(x.d, cfg(), x.traded, x.rosters, x.saved, x.look);

    // ---------- what each team owes, for the Offseason page ----------
    function owesTable(x) {
        const c = cfg(), order = Object.keys(c.finish).map(Number).sort((a, b) => c.finish[a] - c.finish[b] || x.name(a).localeCompare(x.name(b)));
        let h = '<div class="scroll"><table><thead><tr><th>Team</th><th>Finish</th><th class="num">Owes</th><th class="num">From picks</th><th class="num">Buybacks</th><th class="num">Still owed</th><th>Drops</th></tr></thead><tbody>';
        order.forEach(r => {
            const t = M.team(x.d, c, x.traded, r), rest = Math.max(0, t.owes - t.left), s = x.saved[r];
            h += '<tr class="tm tm-' + r + '"><td><b><a href="#offseason/team/' + r + '">' + esc(x.name(r)) + '</a></b></td><td>' + esc(t.finish.replace(/ and Promoted teams$/, '').replace(/s$/, '')) + '</td><td class="num">' + t.owes + '</td><td class="num">' + t.earned +
                '</td><td class="num">' + t.spent + '</td><td class="num"><b>' + rest + '</b>' + (t.left > t.owes ? '<br><small>' + (t.left - t.owes) + ' to spare</small>' : '') + '</td><td>' + (s ? 'Saved' : 'Not yet') + '</td></tr>';
        });
        return h + '</tbody></table></div><p class="small muted">Drop points from returned picks go to buying back a team’s own picks first. What is left counts toward its drops. The teams coming up owe ' + x.d.owed[3][1] + ' each, after the dispersal draft.</p>';
    }

    // ---------- Set your drops ----------
    async function page() {
        const x = await load(true), c = cfg();
        const opts = Object.keys(c.finish).map(Number).map(r => ({ value: r, name: x.name(r), user: x.owners[r] })).sort((a, b) => a.name.localeCompare(b.name));
        const me = Me.get(), mine = opts.find(o => o.value === me.team && String(o.user).toLowerCase() === String(me.user || '').toLowerCase());
        const html = back + '<h1>Set your drops</h1><p class="lede">Choose the players you are giving up. You can come back and change it until your drops are due; the newest entry counts.</p>' +
            (x.trouble ? '<p class="notice"><b>Saving is not open yet.</b> ' + esc(x.trouble) + ' You can still work out your drops here.</p>' : '') + '<div id="drops"></div>';
        return { html, after: () => {
            const box = document.getElementById('drops');
            const ask = () => { box.innerHTML = Me.form(opts, me.team, me.user); Me.wire(opts, (o, u) => { Me.set({ team: o.value, user: u }); me.team = o.value; me.user = u; sheet(o.value, u); }); };
            const sheet = (rid, user) => editor(box, x, rid, user, ask);
            if (mine) sheet(mine.value, me.user); else ask();
        } };
    }

    function editor(box, x, rid, user, change) {
        const c = cfg(), roster = x.rosters[rid] || [], v = M.values(x.d, roster), t = M.team(x.d, c, x.traded, rid), was = x.saved[rid];
        const nm = id => { const r = v.row(id), i = x.look(id) || [id, '', '']; return r ? [r[1], r[2]] : [i[0], i[1]]; };
        const others = v.spare ? roster.filter(id => !v.points(id) && !/^(K|DEF)$/.test((x.look(id) || [])[1] || '')).sort((a, b) => nm(a)[0].localeCompare(nm(b)[0])) : [];
        const e = { players: new Set(was ? was.post.players.map(String) : []), buy: new Set(was ? was.post.buy || [] : []), buyPlayers: new Set(was ? (was.post.buyPlayers || []).map(String) : []), use: was ? +was.post.use || 0 : Math.min(t.left, t.owes) };
        const entry = () => ({ type: 'drops', team: rid, user, players: Array.from(e.players), use: e.use, buy: Array.from(e.buy), buyPlayers: Array.from(e.buyPlayers) });
        const rowFor = (id, set, other) => { const n = nm(id), on = set.has(id); return '<label class="pk' + (on ? ' on' : '') + (other.has(id) ? ' off' : '') + '"><input type="checkbox" data-id="' + esc(id) + '"' + (on ? ' checked' : '') + (other.has(id) ? ' disabled' : '') + '>' +
            '<span class="pn"><b>' + esc(n[0]) + '</b> <small>' + esc(n[1]) + (v.row(id) ? ' &middot; #' + v.row(id)[0] : ' &middot; not on the list') + '</small></span><span class="pv">' + (v.points(id) || 1) + '</span></label>'; };
        const draw = (msg, failed) => {
            const k = M.check(x.d, c, x.traded, rid, roster, entry());
            let h = '<div class="mehead"><div>' + chip(rid, x.name(rid)) + ' <span class="small muted">as ' + esc(user) + '</span></div><button type="button" class="linkish" id="switch">Not you? Switch team</button></div>';
            h += '<div class="facts"><div><span>You owe</span><b>' + t.owes + '</b></div><div><span>From returned picks</span><b>' + t.earned + '</b></div><div><span>Used on buybacks</span><b>' + t.spent + '</b></div><div><span>Left to use</span><b>' + t.left + '</b></div></div>';
            h += t.toDispersal ? '<p class="notice"><b>Your drops go into the dispersal draft.</b> The pool is under its floor, so name them before the draft begins.</p>'
                : '<p>Your drops go into the rookie/free agent draft. They are due at the keeper deadline.</p>';
            if (t.returned.length || t.forced.length) h += '<details><summary>Your picks</summary><ul>' + t.returned.map(p => '<li>' + esc(x.name(p.orig)) + ' ' + pickName(p) + ' goes back to them: <b>+' + M.pickPoints(x.d, c, p) + '</b></li>').join('') +
                t.forced.map(p => '<li>Your ' + pickName(p) + ' comes back from ' + esc(x.name(p.holder)) + ': <b>&minus;' + M.pickPoints(x.d, c, p) + '</b></li>').join('') + '</ul></details>';
            if (t.left) h += '<h2>Drop points</h2><p><label>Use <select id="use">' + Array.from({ length: t.left + 1 }, (q, i) => '<option' + (i === e.use ? ' selected' : '') + '>' + i + '</option>').join('') + '</select> of your ' + t.left + ' toward your drops.</label> <span class="small muted">Anything you hold back can go toward the TMGP Tax.</span></p>';
            h += '<h2>Your players on the drop list</h2><div class="pks" id="pks">' + v.listed.map(id => rowFor(id, e.players, e.buyPlayers)).join('') + '</div>';
            if (others.length) h += '<h3>Not on the list</h3><p class="small">You have fewer than 8 players on the list, so ' + plural(v.spare, 'other player') + ' can count as 1 point' + (v.spare > 1 ? ' each' : '') + '.</p><div class="pks" id="pkx">' + others.map(id => rowFor(id, e.players, e.buyPlayers)).join('') + '</div>';
            if (t.open.length) {
                h += '<h2>Buy back a pick with a player</h2><p>Optional. These players go into the dispersal draft and are on top of what you owe.</p><div class="pks" id="buys">' + t.open.map(p => '<label class="pk' + (e.buy.has(M.pickKey(p)) ? ' on' : '') + '"><input type="checkbox" data-buy="' + M.pickKey(p) + '"' + (e.buy.has(M.pickKey(p)) ? ' checked' : '') + '><span class="pn"><b>Your ' + pickName(p) + '</b> <small>held by ' + esc(x.name(p.holder)) + '</small></span><span class="pv">' + M.pickPoints(x.d, c, p) + '</span></label>').join('') + '</div>';
                if (e.buy.size) h += '<h3>Paid for with</h3><div class="pks" id="buyp">' + v.listed.concat(others).map(id => rowFor(id, e.buyPlayers, e.players)).join('') + '</div>';
            }
            const enough = !k.problems.length;
            h += '<div class="tally' + (failed || x.trouble ? ' fail' : enough ? ' good' : '') + '" role="status"><b>' + k.total + ' of ' + t.owes + '</b><span>' + (enough ? (k.total > t.owes ? 'Covered, with ' + (k.total - t.owes) + ' over. No change is given.' : 'Covered.') : esc(k.problems[0])) + (failed ? ' <b class="warn">' + esc(msg) + '</b>' : x.trouble ? ' <b class="warn">Saving is not open yet, so nothing here is kept.</b>' : '') + '</span>' +
                '<button type="button" class="btn" id="save"' + (enough && !x.trouble ? '' : ' disabled') + '>' + (x.trouble ? 'Not open yet' : was ? 'Save the change' : 'Save my drops') + '</button></div><p id="said" class="small" role="status">' + esc(failed ? '' : msg || '') + '</p>';
            const past = drops().rows().filter(r => r.post.type === 'drops' && +r.post.team === rid).reverse();
            if (past.length) h += '<details><summary>History (' + past.length + ')</summary><ul class="small">' + past.slice(0, 20).map((r, i) => '<li>' + when(r.at) + ', typed as ' + esc(r.post.user) + ': ' + ((r.post.players || []).concat(r.post.buyPlayers || []).map(id => esc(nm(String(id))[0])).join(', ') || 'no players') + (r.post.use ? ', and ' + plural(+r.post.use, 'drop point') : '') + (was && r.at === was.at ? ' <b>(counts)</b>' : '') + '</li>').join('') + '</ul></details>';
            box.innerHTML = h;
            box.querySelector('#switch').onclick = change;
            const use = box.querySelector('#use'); if (use) use.onchange = () => { e.use = +use.value; draw(); };
            const wire = (sel, set) => { const q = box.querySelector(sel); if (q) q.onchange = ev => { const id = ev.target.dataset.id; if (ev.target.checked) set.add(id); else set.delete(id); redraw(id); }; };
            wire('#pks', e.players); wire('#pkx', e.players); wire('#buyp', e.buyPlayers);
            const b = box.querySelector('#buys'); if (b) b.onchange = ev => { const id = ev.target.dataset.buy; if (ev.target.checked) e.buy.add(id); else e.buy.delete(id); if (!e.buy.size) e.buyPlayers.clear(); draw(); };
            box.querySelector('#save').onclick = async ev => {
                ev.target.disabled = true; ev.target.textContent = 'Saving…';
                try { await drops().add(entry()); x.saved = M.latest(drops().rows(), x.owners); editor(box, x, rid, user, change); const s = document.getElementById('said'); if (s) { s.textContent = 'Saved. You can change it any time before your drops are due.'; } }
                catch (err) { draw('Not saved. ' + err.message, true); }
            };
        };
        const redraw = id => { const y = window.scrollY; draw(); const q = Array.from(box.querySelectorAll('input[data-id]')).find(i => i.dataset.id === id && !i.disabled); window.scrollTo(0, y); if (q) q.focus({ preventScroll: true }); };
        draw();
    }

    // ---------- Dispersal pool ----------
    async function poolPage() {
        const x = await load(true), c = cfg(), p = poolOf(x), short = Math.max(0, p.need - p.measured);
        let h = back + '<h1>Dispersal pool</h1><p class="lede">Every player the teams coming up can draft: the relegated rosters, plus what the Championship opponents drop.</p>' +
            (x.trouble ? '<p class="notice"><b>Saved drops could not be read.</b> ' + esc(x.trouble) + ' The relegated rosters below are still right.</p>' : '') +
            Object.keys(c.maybe).map(r => '<p class="notice"><b>Not settled yet.</b> ' + esc(c.maybe[r]) + '</p>').join('') +
            '<p class="cta"><a class="btn" href="#offseason/draft">Draft room</a> <a class="btn ghost" href="#offseason/draft/practice">Practice draft</a></p>';
        h += '<h2>The floor</h2><div class="facts"><div><span>Pool</span><b>' + p.measured + '</b></div><div><span>Floor</span><b>' + p.need + '</b></div><div><span>Short by</span><b>' + short + '</b></div><div><span>Added by drops so far</span><b>' + p.added + '</b></div></div>' +
            '<div class="scroll"><table><thead><tr><th>Relegated team</th><th>Owner</th><th class="num">Floor points</th></tr></thead><tbody>' + p.perTeam.map(t => '<tr><td><b>' + esc(x.name(t.rid)) + '</b>' + (c.maybe[t.rid] ? ' *' : '') + '</td><td>' + esc(x.owners[t.rid]) + '</td><td class="num">' + t.points + '</td></tr>').join('') + '</tbody></table></div>' +
            '<p class="small muted">Floor points go by rank on the locked list: ' + x.d.floor.table.map(r => r[0] + '-' + r[1] + ' are ' + r[2]).join(', ') + '. Measured before any buybacks.</p>';
        if (short) h += '<p>The pool is short, so both Championship opponents put their drops in: ' + c.toDispersal.map(r => { const t = M.team(x.d, c, x.traded, r), s = x.saved[r]; return '<b>' + esc(x.name(r)) + '</b> (' + (s ? 'named' : 'still to name ' + Math.max(0, t.owes - t.left) + ' or more in players') + ')'; }).join(' and ') + '.</p>';
        const how = i => i.h === 'team' ? esc(x.name(i.f)) : chip(i.f, x.name(i.f)) + ' <small>' + (i.h === 'drop' ? 'dropped' : 'buyback') + '</small>';
        const tab = rows => '<div class="scroll"><table><thead><tr><th class="num">Rank</th><th>Player</th><th>Pos</th><th class="opt">NFL</th><th class="num">Floor</th><th>From</th></tr></thead><tbody>' + rows.map(i => '<tr><td class="num">' + (i.r || '–') + '</td><td><b>' + esc(i.n) + '</b></td><td>' + esc(i.p) + '</td><td class="opt">' + esc(i.t) + '</td><td class="num">' + (i.r ? M.floorPoints(x.d, i.r) : '–') + '</td><td>' + how(i) + '</td></tr>').join('') + '</tbody></table></div>';
        const on = p.items.filter(i => i.r), off = p.items.filter(i => !i.r);
        h += '<h2>On the drop list (' + on.length + ')</h2>' + tab(on);
        if (p.extra.length) h += '<h2>Picks</h2><ul>' + p.extra.map(q => '<li><b>' + esc(x.name(q.orig)) + ' ' + pickName(q) + '</b>, unless they buy it back</li>').join('') + '</ul>';
        h += '<h2>Everyone else (' + off.length + ')</h2>' + tab(off);
        return h + '<p class="small muted">Rosters are from Sleeper as they stand now. The pool is set for good when the Office starts the draft.</p>';
    }

    // ---------- Picks ----------
    function picksTables(x) {
        const c = cfg(), pk = M.picks(x.d, c, x.traded), v = p => M.pickPoints(x.d, c, p);
        const forced = {}; Object.keys(c.finish).forEach(r => M.team(x.d, c, x.traded, r).forced.forEach(p => { forced[M.pickKey(p)] = true; }));
        return '<h2>Picks going back</h2><div class="scroll"><table><thead><tr><th>Held by</th><th>Pick</th><th>Goes back to</th><th class="num">Drop points</th></tr></thead><tbody>' + pk.returned.map(p => '<tr' + (down(p.holder) ? '' : ' class="tm tm-' + p.holder + '"') + '><td><b>' + esc(x.name(p.holder)) + '</b></td><td>' + pickName(p) + '</td><td>' + esc(x.name(p.orig)) + (c.maybe[p.orig] ? ' *' : '') + '</td><td class="num">' + (down(p.holder) ? '–' : v(p)) + '</td></tr>').join('') + '</tbody></table></div>' +
            '<h2>Picks to buy back</h2><div class="scroll"><table><thead><tr><th>Team</th><th>Pick</th><th>Held by</th><th class="num">Cost</th><th>Buyback</th></tr></thead><tbody>' + pk.buyable.map(p => '<tr class="tm tm-' + p.orig + '"><td><b>' + esc(x.name(p.orig)) + '</b></td><td>' + pickName(p) + '</td><td>' + esc(x.name(p.holder)) + '</td><td class="num">' + v(p) + '</td><td>' + (forced[M.pickKey(p)] ? 'Required, from drop points' : 'Optional, with a player') + '</td></tr>').join('') + '</tbody></table></div>';
    }
    return { page, poolPage, load, poolOf, owesTable, picksTables, Me, chip, when, pickName, down };
})();
