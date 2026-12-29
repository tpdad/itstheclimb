// It's the Climb: the dispersal draft room. draftmath.js works out the draft from the entries; this file only shows it.
// #offseason/draft is the real one. #offseason/draft/practice is a practice draft kept on the visitor's own page.
const Draft = (() => {
    'use strict';
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const D = DraftMath, back = '<p><a href="#offseason">&larr; Offseason</a></p>';
    let book = null, timer = 0;
    const real = () => book || (book = Ledger.open(ITC.offseason.season, 'draft'));
    // The pool as draft items, frozen into the setup entry so later roster moves do not change it.
    const items = (x, p) => p.items.map(i => ({ k: i.k, n: i.n, p: i.p, t: i.t, r: i.r, f: x.name(i.f) }))
        .concat(p.extra.map(q => ({ k: DropMath.pickKey(q), n: x.name(q.orig) + ' ' + Drops.pickName(q), p: 'PICK', t: '', r: 0, f: x.name(q.holder) })));
    const setup = (seats, rounds, hours, list) => Ledger.office({ type: 'setup', seats, rounds, hours, items: list });
    const ago = at => { const m = Math.max(0, Math.round((Date.now() - Date.parse(at.slice(0, 19) + 'Z')) / 60000)); return m < 1 ? 'less than a minute' : m < 60 ? m + ' min' : m < 2880 ? Math.floor(m / 60) + ' hr ' + (m % 60) + ' min' : Math.floor(m / 1440) + ' days'; };

    async function page(arg) {
        clearInterval(timer);
        const practice = arg === 'practice';
        if (practice) {
            const x = await Drops.load(true);
            return { html: back + '<h1>Practice draft</h1><p class="lede">Try the draft room with tonight’s pool. This is only on your screen: nothing is saved or sent, and nobody else sees it.</p><div id="room"></div>', after: () => begin(x) };
        }
        let trouble = '';
        try { await real().refresh(); } catch (e) { trouble = e.message; }
        const s = D.run(real().rows(), Ledger.isOffice);
        if (!s.setup) return back + '<h1>Dispersal draft</h1><p class="notice"><b>The draft has not started.</b> The Office opens this room once the order is set.' + (trouble ? ' <span class="small">(' + esc(trouble) + ')</span>' : '') + '</p>' +
            '<p class="cta"><a class="btn" href="#offseason/draft/practice">Try a practice draft</a> <a class="btn ghost" href="#offseason/pool">See the pool</a></p>' + how();
        return { html: back + '<h1>Dispersal draft</h1><div id="room"></div>', after: () => room(real(), { practice: false }) };
    }
    const how = () => '<h2>How it works</h2><ul class="rules"><li>Pick your team and type your Sleeper username to confirm it is you.</li><li>When you are on the clock, press Draft next to a player, then confirm.</li>' +
        '<li>You do not have to wait for your turn. Add players to <b>your list</b> in the order you want them. When your turn comes, the top one still available is picked for you, even if you are not here.</li>' +
        '<li>It is a snake: the team that picks last in a round picks first in the next.</li></ul>';

    function begin(x) {
        const el = document.getElementById('room'), list = items(x, Drops.poolOf(x));
        el.innerHTML = '<div class="who"><label>You pick<select id="pslot"><option value="0">1st</option><option value="1">2nd</option><option value="2">3rd</option><option value="3">4th</option></select></label><button type="button" class="btn" id="pgo">Start practice</button></div>' + how();
        document.getElementById('pgo').onclick = async () => {
            const me = +document.getElementById('pslot').value, L = Ledger.local();
            await L.add(setup([0, 1, 2, 3].map(i => ({ name: i === me ? 'You' : 'Team ' + (i + 1), user: i === me ? 'you' : 'bot' })), 18, 0, list));
            room(L, { practice: true, seat: me, user: 'you' });
        };
    }

    async function bots(L, me) {       // practice only: the other teams take the best ranked player left
        for (let i = 0; i < 400; i++) {
            const s = D.run(L.rows(), Ledger.isOffice);
            if (s.clock < 0 || s.clock === me) return;
            const free = s.order.filter(k => D.free(s, k) && !/^(K|DEF)$/.test(s.items[k].p)), pick = free[0] || s.order.find(k => D.free(s, k));
            await L.add({ type: 'pick', seat: s.clock, user: 'bot', k: pick });
        }
    }

    function room(L, o) {
        const el = document.getElementById('room');
        let s = D.run(L.rows(), Ledger.isOffice), seat = -1, user = '', sure = '', want = null, find = '', pos = '', note = '', busy = false;
        if (o.practice) { seat = o.seat; user = o.user; }
        else { const m = Drops.Me.get(), i = s.seats.findIndex(q => D.same(q.name, m.seat) && D.same(q.user, m.user)); if (i >= 0) { seat = i; user = m.user; } }
        el.innerHTML = '<div id="d-top"></div><div class="droom"><section id="d-pool"></section><aside id="d-me"></aside></div><section id="d-board"></section>';
        const $ = id => document.getElementById(id);
        const saved = () => (seat < 0 ? [] : D.left(s, seat));
        const list = () => want || saved();
        const changed = () => want !== null && want.join() !== saved().join();
        const seatChip = (i, extra) => '<span class="tchip seat-' + i + '">' + esc(s.seats[i].name) + (extra || '') + '</span>';

        function top() {
            const n = s.picks.length, r = Math.floor(n / s.seats.length) + 1, i = n % s.seats.length + 1;
            let h;
            if (s.done) h = '<div class="clock"><div><b>The draft is over.</b> ' + n + ' picks were made.</div></div>';
            else {
                const nextUp = []; for (let q = n + 1; q < Math.min(s.total, n + 5); q++) nextUp.push(seatChip(D.seatFor(q, s.seats.length)));
                h = '<div class="clock' + (s.clock === seat ? ' mine' : '') + '"><div><span class="cl">On the clock &middot; pick ' + r + '.' + String(i).padStart(2, '0') + '</span><b class="cn">' + (s.clock === seat ? 'You are up' : esc(s.seats[s.clock].name)) + '</b>' +
                    (o.practice ? '' : '<span class="small">On the clock for ' + ago(s.since) + (s.setup.hours ? '. Each pick has ' + s.setup.hours + ' hours.' : '') + '</span>') + '</div><div class="nx"><span class="cl">Next</span>' + nextUp.join('') + '</div></div>';
            }
            const lastOnes = s.picks.slice(-3).reverse().map(p => '<li>' + seatChip(p.seat) + ' <b>' + esc(s.items[p.k].n) + '</b> <small>' + esc(s.items[p.k].p) + (p.how === 'list' ? ', from their list' : p.how === 'office' ? ', by the Office' : '') + '</small></li>').join('');
            $('d-top').innerHTML = h + (lastOnes ? '<ul class="lately">' + lastOnes + '</ul>' : '');
        }
        function mine() {
            if (seat < 0) {
                const opts = s.seats.map((q, i) => ({ value: i, name: q.name, user: q.user })), m = Drops.Me.get();
                $('d-me').innerHTML = '<h2>Your team</h2>' + Drops.Me.form(opts, '', m.user) + '<p class="small muted">Just watching? You do not need to do this.</p>';
                Drops.Me.wire(opts, (q, u) => { seat = q.value; user = u; Drops.Me.set(Object.assign(Drops.Me.get(), { seat: q.name, user: u })); draw(); });
                return;
            }
            const l = list(), got = s.picks.filter(p => p.seat === seat);
            $('d-me').innerHTML = '<h2>Your list</h2><p class="small">Players you want, best first. When your turn comes, the top one still available is picked for you.</p>' +
                (l.length ? '<ol class="mylist">' + l.map((k, i) => '<li><span class="pn"><b>' + esc(s.items[k].n) + '</b> <small>' + esc(s.items[k].p) + '</small></span><button type="button" data-up="' + i + '" aria-label="Move ' + esc(s.items[k].n) + ' up"' + (i ? '' : ' disabled') + '>&uarr;</button><button type="button" data-dn="' + i + '" aria-label="Move ' + esc(s.items[k].n) + ' down"' + (i < l.length - 1 ? '' : ' disabled') + '>&darr;</button><button type="button" data-rm="' + i + '" aria-label="Take ' + esc(s.items[k].n) + ' off the list">&times;</button></li>').join('') + '</ol>'
                    : '<p class="muted">Nothing on it yet. Press + next to a player.</p>') +
                (changed() ? '<p><button type="button" class="btn" id="keep"' + (busy ? ' disabled' : '') + '>' + (s.clock === seat && l.length ? 'Save and pick ' + esc(s.items[l[0]].n) + ' now' : 'Save my list') + '</button> <button type="button" class="linkish" id="drop">Undo changes</button></p><p class="small bad">Not saved yet.</p>' : (l.length ? '<p class="small">Saved.</p>' : '')) +
                '<p id="d-note" class="small bad" role="status">' + esc(note) + '</p>' +
                '<h3>' + (o.practice ? 'Your picks' : esc(s.seats[seat].name)) + ' (' + got.length + ')</h3>' + (got.length ? '<ol class="small">' + got.map(p => '<li>' + esc(s.items[p.k].n) + ' <small>' + esc(s.items[p.k].p) + '</small></li>').join('') + '</ol>' : '<p class="muted small">No picks yet.</p>') +
                (o.practice ? '' : '<p><button type="button" class="linkish" id="switch">Not you? Switch team</button></p>');
            const edit = f => { const c = list().slice(); f(c); want = c; draw(); };
            $('d-me').onclick = ev => {
                const b = ev.target.closest('button'); if (!b) return;
                if (b.dataset.up) edit(c => { const i = +b.dataset.up; c.splice(i - 1, 0, c.splice(i, 1)[0]); });
                else if (b.dataset.dn) edit(c => { const i = +b.dataset.dn; c.splice(i + 1, 0, c.splice(i, 1)[0]); });
                else if (b.dataset.rm) edit(c => { c.splice(+b.dataset.rm, 1); });
                else if (b.id === 'drop') { want = null; draw(); }
                else if (b.id === 'keep') send({ type: 'list', seat, user, keys: list() }, () => { want = null; });
                else if (b.id === 'switch') { seat = -1; want = null; draw(); }
            };
        }
        function rows() {
            const q = find.toLowerCase(), on = new Set(list()), up = s.clock === seat && seat >= 0;
            const show = s.order.filter(k => { const i = s.items[k]; return D.free(s, k) && (!pos || i.p.replace(/\d+$/, '') === pos) && (!q || (i.n + ' ' + i.t).toLowerCase().indexOf(q) >= 0); });
            return '<p class="small muted">' + show.length + ' available</p><div class="pks">' + show.map(k => { const i = s.items[k];
                return '<div class="pk"><span class="pr">' + (i.r || '–') + '</span><span class="pn"><b>' + esc(i.n) + '</b> <small>' + esc(i.p) + (i.t ? ' &middot; ' + esc(i.t) : '') + '</small></span>' +
                    (seat < 0 ? '' : (up ? (sure === k ? '<button type="button" class="btn mini" data-yes="' + esc(k) + '"' + (busy ? ' disabled' : '') + '>Confirm</button><button type="button" class="linkish" data-no="1">Cancel</button>' : '<button type="button" class="btn mini" data-pick="' + esc(k) + '">Draft</button>') : '') +
                        (sure === k ? '' : on.has(k) ? '<span class="small muted onl">On your list</span>' : '<button type="button" class="plus" data-add="' + esc(k) + '" aria-label="Add ' + esc(i.n) + ' to your list">+</button>')) + '</div>'; }).join('') + '</div>';
        }
        function pool() {
            if (!$('d-rows')) {
                $('d-pool').innerHTML = '<h2>Available</h2><div class="filt"><input type="text" id="d-find" placeholder="Find a player" aria-label="Find a player" maxlength="40"><span id="d-pos">' + ['', 'QB', 'RB', 'WR', 'TE', 'K', 'DEF', 'PICK'].map(p => '<button type="button" data-pos="' + p + '">' + (p === '' ? 'All' : p === 'PICK' ? 'Picks' : p) + '</button>').join('') + '</span></div><div id="d-rows"></div>';
                $('d-find').oninput = ev => { find = ev.target.value; $('d-rows').innerHTML = rows(); };
                $('d-pos').onclick = ev => { const b = ev.target.closest('button'); if (b) { pos = b.dataset.pos; pool(); } };
                $('d-rows').onclick = ev => {
                    const b = ev.target.closest('button'); if (!b) return;
                    if (b.dataset.add) { want = list().concat(b.dataset.add); draw(); }
                    else if (b.dataset.pick) { sure = b.dataset.pick; $('d-rows').innerHTML = rows(); }
                    else if (b.dataset.no) { sure = ''; $('d-rows').innerHTML = rows(); }
                    else if (b.dataset.yes) { const k = b.dataset.yes, n = s.picks.length; send({ type: 'pick', seat, user, k }, () => { if (!s.picks[n] || s.picks[n].k !== k) note = 'That pick did not count. The board had already moved on.'; }); }
                };
            }
            $('d-pos').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.pos === pos));
            $('d-rows').innerHTML = rows();
        }
        function board() {
            let h = '<h2>The board</h2><div class="scroll"><table class="dboard"><thead><tr><th>Rd</th>' + s.seats.map(q => '<th>' + esc(q.name) + '</th>').join('') + '</tr></thead><tbody>';
            const m = s.seats.length, grid = {}; s.picks.forEach(p => { grid[Math.floor(p.n / m) + '-' + p.seat] = p; });
            const upto = s.done ? Math.ceil(s.picks.length / m) : s.rounds;
            for (let r = 0; r < upto; r++) h += '<tr><td class="rank">' + (r + 1) + '</td>' + s.seats.map((q, i) => { const p = grid[r + '-' + i], here = !s.done && Math.floor(s.picks.length / m) === r && s.clock === i;
                return '<td class="seat-' + i + (p ? ' got' : '') + (here ? ' here' : '') + '">' + (p ? '<b>' + esc(s.items[p.k].n) + '</b><small>' + esc(s.items[p.k].p) + '</small>' : here ? '<small>On the clock</small>' : '') + '</td>'; }).join('') + '</tr>';
            $('d-board').innerHTML = h + '</tbody></table></div>';
        }
        function draw() { top(); mine(); pool(); board(); }
        async function send(post, then) {
            if (busy) return;
            busy = true; note = '';
            try { await L.add(post); if (o.practice) await bots(L, seat); sure = ''; s = D.run(L.rows(), Ledger.isOffice); then(); }
            catch (e) { note = 'Not saved. ' + e.message; }
            busy = false; draw();
        }
        (o.practice ? bots(L, seat).then(() => { s = D.run(L.rows(), Ledger.isOffice); draw(); }) : draw());
        if (!o.practice) {
            // Look for new entries while the page is open and in view: every 15 seconds, slower once nothing has happened for a while.
            let quiet = 0, skip = 0;
            timer = setInterval(async () => {
                if (!document.getElementById('d-top')) return clearInterval(timer);
                if (document.hidden || busy || (quiet > 40 && ++skip % 4)) return;
                try {
                    if (await L.refresh()) { quiet = 0; const was = s.setup.at; s = D.run(L.rows(), Ledger.isOffice); if (s.setup.at !== was) return room(L, o); if (sure && !D.free(s, sure)) sure = ''; if (want) want = want.filter(k => D.free(s, k)); draw(); }
                    else { quiet++; top(); }
                } catch (e) { /* offline for a moment: try again next time */ }
            }, 15000);
        }
    }
    return { page, items, setup, real };
})();
