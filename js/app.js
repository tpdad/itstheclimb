// It's the Climb: pages. Built so far: the shell, live Sleeper data, and the weekly write-ups.
(function () {
    'use strict';
    const main = document.getElementById('main');
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g,
        c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const pts = n => (Math.round((n || 0) * 100) / 100).toFixed(2);
    const ord = n => ({ 1: '1st', 2: '2nd', 3: '3rd' }[n] || n + 'th');
    const record = t => t.wins + '-' + t.losses + (t.ties ? '-' + t.ties : '');
    const cfg = key => ITC.levels.find(l => l.key === key);
    const dot = key => '<span class="lvdot lv-' + key + '"></span>';

    function logo(t, big) {
        if (!t.logo) return '<span class="logo' + (big ? ' big' : '') + '"></span>';
        return '<img class="logo' + (big ? ' big' : '') + '" src="' + esc(t.logo) +
            '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">';
    }
    function teamCell(lv, t) {
        return '<div class="team">' + logo(t) + '<a href="#team/' + lv.key + '/' + t.rosterId + '">' +
            esc(t.name) + '</a></div>';
    }

    // Where the fantasy season stands, from Sleeper's NFL clock and the league's own settings.
    function weekInfo(st, lg) {
        const start = (lg.settings && lg.settings.playoff_week_start) || 15;
        const sameSeason = String(st.season) === String(lg.season);
        let week, phase;
        if (!sameSeason || st.season_type === 'post' || st.season_type === 'off') {
            week = ITC.lastWeek; phase = 'done';
        } else if (st.season_type === 'pre') {
            week = 1; phase = 'pre';
        } else {
            week = Math.min(Math.max(st.week || 1, 1), ITC.lastWeek);
            phase = st.week > ITC.lastWeek ? 'done' : (week >= start ? 'playoffs' : 'regular');
        }
        const label = phase === 'done' ? lg.season + ' season complete'
            : phase === 'pre' ? lg.season + ' season, not started'
            : phase === 'playoffs' ? lg.season + ' season, week ' + week + ' (playoffs)'
            : lg.season + ' season, week ' + week;
        return { week, phase, label, playoffStart: start };
    }

    // ---------- Home ----------
    async function home() {
        const [st, lvs] = await Promise.all([Sleeper.state(), Promise.all(ITC.levels.map(Sleeper.level))]);
        const wi = weekInfo(st, lvs[0].league);
        // Two live facts for the top of the page, worked out from this week's scores.
        let tiles = '';
        if (wi.phase === 'regular' || wi.phase === 'playoffs') {
            const weeks = await Promise.all(lvs.map(lv => Sleeper.matchups(lv.id, wi.week).catch(() => [])));
            let close = null, top = null;
            lvs.forEach((lv, i) => {
                (weeks[i] || []).forEach(m => {
                    if (m.matchup_id != null && m.points > 0 && (!top || m.points > top.m.points)) top = { lv, m };
                });
                pairUp(weeks[i]).forEach(g => {
                    const a = g[0].points || 0, b = g[1].points || 0;
                    if (a > 0 && b > 0 && (!close || Math.abs(a - b) < close.gap)) close = { lv, g, gap: Math.abs(a - b) };
                });
            });
            const who = (lv, m) => lv.byRoster[m.roster_id] || { name: 'Team ' + m.roster_id, logo: '', rosterId: m.roster_id };
            const trow = (lv, m) => '<span class="trow">' + logo(who(lv, m)) + '<span class="tn">' + esc(who(lv, m).name) + '</span><b>' + pts(m.points) + '</b></span>';
            if (close) {
                const g = close.g.slice().sort((x, y) => y.points - x.points);
                tiles += '<a class="tile" href="#game/' + close.lv.key + '/' + wi.week + '/' + g[0].matchup_id + '"><span class="tl">Closest game this week so far</span>' +
                    trow(close.lv, g[0]) + trow(close.lv, g[1]) + '<span class="tf">' + dot(close.lv.key) + esc(close.lv.name) + '</span></a>';
            }
            if (top)
                tiles += '<a class="tile" href="#team/' + top.lv.key + '/' + top.m.roster_id + '"><span class="tl">Top score this week so far</span>' +
                    trow(top.lv, top.m) + '<span class="tf">' + dot(top.lv.key) + esc(top.lv.name) + '</span></a>';
        }
        // The Dynasty Rankings leader, from the official workbook, shown in the leader's own colours.
        let count = (tiles.match(/class="tile"/g) || []).length;
        const lead = await Docs.leader().catch(() => null);
        if (lead) {
            const all = [].concat.apply([], lvs.map(lv => lv.teams));
            tiles += '<a class="tile leader" href="#rankings"><span class="tl">Dynasty Rankings leader</span>' + lead.names.map(n => {
                const t = all.find(x => x.name.trim().toLowerCase() === n.trim().toLowerCase());
                return '<span class="trow">' + (t ? logo(t) : '') + '<span class="tn">' + esc(n) + '</span><b>' + pts(lead.score) + '</b></span>';
            }).join('') + '<span class="tf">' + esc(lead.note) + '</span></a>';
            count++;
        }
        let h = '<div class="hero"><div class="hero-art" aria-hidden="true"></div><div class="hm"><h1>' + esc(ITC.name) + '</h1><p>Three levels. Win and move up. Lose and move down.</p><p class="when">' +
            esc(wi.label) + '</p><p class="cta"><a class="btn" href="#levels/top">This week\u2019s matchups</a><a class="btn ghost" href="#rankings">Rankings</a></p></div>' +
            '</div>' + (tiles ? '<div class="hs' + (count === 3 ? ' three' : '') + '">' + tiles + '</div>' : '') + '<p class="notice" id="notice" hidden></p><p class="note" id="latest" hidden></p><div class="grid3">';
        lvs.forEach(lv => {
            h += '<section class="card"><h2 class="cardhead">' + dot(lv.key) + '<a href="#levels/' + lv.key + '">' + esc(lv.name) + '</a></h2>';
            lv.teams.forEach(t => {
                h += '<a class="line' + (t.rank === 1 ? ' first' : '') + '" href="#team/' + lv.key + '/' + t.rosterId + '"><span class="rk">' +
                    t.rank + '</span>' + logo(t) + '<span class="nm">' + esc(t.name) + '</span><span class="wl">' + record(t) + '</span></a>';
            });
            h += '<a class="cardfoot" href="#levels/' + lv.key + '">Matchups and full standings</a></section>';
        });
        h += '</div><p class="small muted">In order of wins, then points scored.</p>';
        return { html: h, after: () => {
            unread().then(u => {
                const el = document.getElementById('notice');
                if (!el || !u) return;
                el.innerHTML = '<b>New from the Office of the Commissioner:</b> <a href="#office">' + esc(u.title) + '</a>';
                el.hidden = false;
            });
            Feed.posts().then(ps => {
                const el = document.getElementById('latest');
                if (!el || !ps.length) return;
                el.innerHTML = 'Latest write-up: <a href="#week">' + esc(ps[0].title) + '</a>';
                el.hidden = false;
            }).catch(() => {});
        } };
    }

    // ---------- Levels: standings and matchups ----------
    function pairUp(rows) {
        const games = {};
        (rows || []).forEach(m => {
            if (m.matchup_id == null) return;
            (games[m.matchup_id] = games[m.matchup_id] || []).push(m);
        });
        return Object.keys(games).sort((a, b) => a - b).map(k => games[k]).filter(g => g.length === 2);
    }
    async function levels(key, weekArg) {
        const l = cfg(key) || ITC.levels[0];
        const [st, lv] = await Promise.all([Sleeper.state(), Sleeper.level(l)]);
        const wi = weekInfo(st, lv.league);
        let wk = parseInt(weekArg, 10);
        if (!(wk >= 1 && wk <= ITC.lastWeek)) wk = wi.week;
        const rows = wi.phase === 'pre' ? [] : await Sleeper.matchups(l.id, wk);

        let h = '<h1>Levels</h1><div class="tabs">' + ITC.levels.map(x =>
            '<a href="#levels/' + x.key + '"' + (x.key === l.key ? ' class="on"' : '') + '>' + dot(x.key) + esc(x.name) + '</a>').join('') +
            '</div><h2>' + esc(lv.name) + ' standings</h2><div class="scroll"><table><thead><tr><th></th><th>Team</th>' +
            '<th class="opt">Owner</th><th class="opt">Division</th><th class="num">W-L</th><th class="num">PF</th><th class="num opt">PA</th>' +
            '</tr></thead><tbody>';
        lv.teams.forEach(t => {
            h += '<tr><td class="rank">' + t.rank + '</td><td>' + teamCell(lv, t) + '</td><td class="opt">' + esc(t.owner) +
                '</td><td class="opt">' + esc(lv.divNames[t.division] || (t.division ? 'Division ' + t.division : '')) +
                '</td><td class="num">' + record(t) + '</td><td class="num">' + pts(t.pf) +
                '</td><td class="num opt">' + pts(t.pa) + '</td></tr>';
        });
        h += '</tbody></table></div><p class="small muted">In order of wins, then points scored. ' +
            esc(wi.label) + '.</p>';

        h += '<h2>Matchups</h2><p><label>Week <select id="wk">';
        for (let w = 1; w <= ITC.lastWeek; w++)
            h += '<option value="' + w + '"' + (w === wk ? ' selected' : '') + '>' + w +
                (w >= wi.playoffStart ? ' (playoffs)' : '') + '</option>';
        h += '</select></label></p>';
        const ahead = wi.phase !== 'done' && wk > wi.week;
        const games = ahead && wk >= wi.playoffStart ? [] : pairUp(rows);
        if (!games.length) {
            h += '<p class="muted">' + (ahead && wk >= wi.playoffStart ? 'Playoff pairings are set when the regular season ends.'
                : 'Sleeper has no matchups for week ' + wk + ' yet.') + '</p>';
        } else {
            h += '<div class="grid2">';
            games.forEach(g => {
                g.sort((a, b) => a.roster_id - b.roster_id);
                const hi = Math.max(g[0].points || 0, g[1].points || 0);
                const tied = (g[0].points || 0) === (g[1].points || 0);
                h += '<div class="game">';
                g.forEach(m => {
                    const t = lv.byRoster[m.roster_id] || { name: 'Team ' + m.roster_id, rosterId: m.roster_id, logo: '' };
                    h += '<div class="side' + (!tied && (m.points || 0) === hi ? ' lead' : '') + '">' + teamCell(lv, t) +
                        '<span class="pts">' + (ahead ? '' : scoreBit(m.points) + projBit(wi, l.key, wk, m.roster_id)) + '</span></div>';
                });
                h += '<a class="more" href="#game/' + l.key + '/' + wk + '/' + g[0].matchup_id + '">Lineups</a></div>';
            });
            h += '</div>';
        }
        if (games.length && wk >= wi.playoffStart)
            h += '<p class="note small">Weeks ' + wi.playoffStart + ' to ' + ITC.lastWeek + ' are the playoffs. These are the ' +
                'pairings as Sleeper has them. The relegation tournament can be tracked off Sleeper, so its results come ' +
                'from the commissioner.</p>';
        return { html: h, after: () => {
            const sel = document.getElementById('wk');
            if (sel) sel.onchange = () => { location.hash = 'levels/' + l.key + '/' + sel.value; };
        } };
    }

    // ---------- Team: roster and picks ----------
    function ownedPicks(lv, traded, rosterId) {
        const out = [];
        ITC.pickSeasons.forEach(season => ITC.pickRounds.forEach(round => {
            lv.teams.forEach(orig => {
                let owner = orig.rosterId;
                (traded || []).forEach(p => {
                    if (String(p.season) === String(season) && p.round === round && p.roster_id === orig.rosterId)
                        owner = p.owner_id;
                });
                if (owner === rosterId) out.push({ season, round, from: orig.rosterId === rosterId ? null : orig });
            });
        }));
        return out;
    }
    const SLOT = { SUPER_FLEX: 'SFLX', REC_FLEX: 'W/T', FLEX: 'FLEX' };
    const slotName = s => SLOT[s] || s || '';
    function pickText(lv, p) {
        const orig = lv.byRoster[p.roster_id];
        return p.season + ' ' + ord(p.round) + (orig ? ' (' + orig.name + ')' : '');
    }
    async function team(key, rid) {
        const l = cfg(key);
        if (!l) return notFound();
        const [st, lv] = await Promise.all([Sleeper.state(), Sleeper.level(l)]);
        const t = lv.byRoster[parseInt(rid, 10)];
        if (!t) return notFound();
        const wi = weekInfo(st, lv.league);
        const last = wi.phase === 'pre' ? 0 : wi.week;
        const over = w => wi.phase === 'done' || w < wi.week;
        const range = Array.from({ length: last }, (_, i) => i + 1);
        const [traded, pl, weeks, txs] = await Promise.all([Sleeper.tradedPicks(l.id), Sleeper.players(),
            Promise.all(range.map(w => Sleeper.matchups(l.id, w, over(w)).catch(() => []))),
            Promise.all((range.length ? range : [1]).map(w => Sleeper.transactions(l.id, w, over(w)).catch(() => [])))]);
        const P = id => pl[id] || [id === '0' ? 'Empty' : 'Player ' + id, '', ''];
        const row = (slot, id) => { const p = P(id); return '<tr><td>' + esc(slot) + '</td><td><b>' + esc(p[0]) +
            '</b></td><td>' + esc(p[1]) + '</td><td>' + esc(p[2]) + '</td></tr>'; };
        const table = body => '<div class="scroll"><table><thead><tr><th>Slot</th><th>Player</th><th>Pos</th><th>NFL</th>' +
            '</tr></thead><tbody>' + body + '</tbody></table></div>';

        // Results, week by week. A week counts once it is over.
        const games = [], all = [];
        range.forEach(w => {
            const rows = weeks[w - 1] || [];
            if (over(w)) rows.forEach(m => { if (m.matchup_id != null && m.points > 0) all.push(m.points); });
            const me = rows.find(m => m.roster_id === t.rosterId);
            if (!me || me.matchup_id == null) return;
            const opp = rows.find(m => m.matchup_id === me.matchup_id && m.roster_id !== t.rosterId);
            if (!opp) return;
            games.push({ w, me, opp, done: over(w) });
        });
        const played = games.filter(g => g.done && g.me.points > 0);
        const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
        const mine = played.map(g => g.me.points);
        const hi = played.slice().sort((x, y) => y.me.points - x.me.points)[0];
        const lo = played.slice().sort((x, y) => x.me.points - y.me.points)[0];
        const fact = (k, v) => '<div><span>' + k + '</span><b>' + v + '</b></div>';

        const form = games.filter(g => g.done).map(g => {
            const r = g.me.points > g.opp.points ? 'W' : g.me.points < g.opp.points ? 'L' : 'T';
            return '<a class="res res' + r + '" href="#game/' + lv.key + '/' + g.w + '/' + g.me.matchup_id + '" title="Week ' + g.w + ': ' +
                pts(g.me.points) + ' to ' + pts(g.opp.points) + '">' + r + '</a>';
        }).join('');
        let h = '<p class="small"><a href="#levels/' + lv.key + '">&larr; ' + esc(lv.name) + '</a></p>' +
            '<div class="banner">' + logo(t, true) + '<div class="bn"><h1>' + esc(t.name) + '</h1><div class="sub">' + dot(lv.key) +
            esc(lv.name) + ' &middot; ' + esc(t.owner) + '</div>' + (form ? '<div class="form">' + form + '</div>' : '') + '</div></div>' +
            '<div class="facts">' + fact('Record', record(t)) + fact('Standing', ord(t.rank) + ' of ' + lv.teams.length) +
            fact('Points for', pts(t.pf)) + fact('Points against', pts(t.pa)) + '</div>';
        if (played.length) {
            h += '<div class="facts">' + fact('Average score', pts(mean(mine))) + fact('Last 3 weeks', pts(mean(mine.slice(-3)))) +
                fact('League average', pts(mean(all))) + fact('High', pts(hi.me.points) + ' <small>wk ' + hi.w + '</small>') +
                fact('Low', pts(lo.me.points) + ' <small>wk ' + lo.w + '</small>') + '</div>';
        }
        h += '<p class="jump">' + [['results', 'Results'], ['roster', 'Roster'], ['picks', 'Picks'], ['trades', 'Trades']].map(j =>
            '<button type="button" data-jump="sec-' + j[0] + '">' + j[1] + '</button>').join('') + (key === 'top' ? '<a class="jumplink" href="#offseason/team/' + t.rosterId + '">Offseason sheet</a>' : '') + '</p>';

        h += '<h2 id="sec-results">Results</h2>';
        if (!games.length) h += '<p class="muted">No games yet.</p>';
        else {
            h += '<div class="scroll results"><table><thead><tr><th>Week</th><th>Opponent</th><th></th><th class="num">Score</th>' +
                '<th class="num">Opp</th><th></th></tr></thead><tbody>';
            games.forEach(g => {
                const o = lv.byRoster[g.opp.roster_id] || { name: 'Team ' + g.opp.roster_id, rosterId: g.opp.roster_id, logo: '' };
                const res = !g.done ? '<span class="muted">This week</span>' : g.me.points > g.opp.points ? '<span class="res resW">W</span>'
                    : g.me.points < g.opp.points ? '<span class="res resL">L</span>' : '<span class="res resT">T</span>';
                h += '<tr><td>' + g.w + (g.w >= wi.playoffStart ? ' <small class="muted">playoffs</small>' : '') + '</td><td>' + teamCell(lv, o) +
                    '</td><td>' + res + '</td><td class="num">' + pts(g.me.points) + '</td><td class="num">' + pts(g.opp.points) +
                    '</td><td><a href="#game/' + lv.key + '/' + g.w + '/' + g.me.matchup_id + '">Lineups</a></td></tr>';
            });
            h += '</tbody></table></div><p class="small muted">Head-to-head scores as Sleeper has them. ' +
                'Averages count finished weeks only.</p>';
        }

        const slots = (lv.league.roster_positions || []).filter(s => s !== 'BN');
        const starters = t.starters.filter(Boolean);
        h += '<h2 id="sec-roster">Roster</h2><h3>Starters</h3>' + table(starters.map((id, i) => row(slotName(slots[i]), id)).join(''));
        const posOrder = { QB: 1, RB: 2, WR: 3, TE: 4, K: 5, DEF: 6 };
        const byPos = (a, b) => (posOrder[P(a)[1]] || 9) - (posOrder[P(b)[1]] || 9) || P(a)[0].localeCompare(P(b)[0]);
        const not = (ids, drop) => ids.filter(id => drop.indexOf(id) < 0);
        const bench = not(not(not(t.players, starters), t.taxi), t.reserve).sort(byPos);
        h += '<h3>Bench</h3>' + (bench.length ? table(bench.map(id => row('Bench', id)).join('')) : '<p class="muted">None.</p>');
        if (t.taxi.length) h += '<h3>Taxi</h3>' + table(t.taxi.slice().sort(byPos).map(id => row('Taxi', id)).join(''));
        if (t.reserve.length) h += '<h3>Injured reserve</h3>' + table(t.reserve.slice().sort(byPos).map(id => row('IR', id)).join(''));

        const picks = ownedPicks(lv, traded, t.rosterId);
        h += '<h2 id="sec-picks">Draft picks</h2>';
        if (!picks.length) h += '<p class="muted">No picks in rounds 1 to 3 for ' + ITC.pickSeasons.join(', ') + '.</p>';
        else {
            h += '<div class="scroll"><table><thead><tr><th>Season</th><th>Round</th><th>Whose pick</th></tr></thead><tbody>' +
                picks.map(p => '<tr><td>' + p.season + '</td><td>' + ord(p.round) + '</td><td>' +
                    (p.from ? esc(p.from.name) : 'Own') + '</td></tr>').join('') + '</tbody></table></div>';
        }
        h += '<p class="small muted">Rounds 1 to 3 for ' + ITC.pickSeasons.join(', ') +
            ', as Sleeper lists them for this level today.</p>';

        const trades = [].concat.apply([], txs).filter(x => x && x.type === 'trade' && x.status === 'complete' &&
            (x.roster_ids || []).indexOf(t.rosterId) >= 0).sort((x, y) => (y.status_updated || 0) - (x.status_updated || 0));
        h += '<h2 id="sec-trades">Trades this season</h2>';
        if (!trades.length) h += '<p class="muted">None.</p>';
        const V = trades.length ? await Values.load().catch(() => null) : null;
        trades.forEach(x => {
            // Each thing that changed hands, with today's value from the trade chart beside it. Not on the chart, or waiver budget: 0.
            let gotV = 0, gaveV = 0;
            const item = (text, v, add) => { if (V) { if (add) gotV += v; else gaveV += v; } return text + (V ? ' (' + v + ')' : ''); };
            const side = (map, id, add) => Object.keys(map || {}).filter(p => map[p] === id).map(p => item(P(p)[0], V ? V.of(p) : 0, add));
            const got = side(x.adds, t.rosterId, true).concat((x.draft_picks || []).filter(p => p.owner_id === t.rosterId).map(p => item(pickText(lv, p), Values.pick(+p.season, p.round), true)))
                .concat((x.waiver_budget || []).filter(b => b.receiver === t.rosterId).map(b => '$' + b.amount + ' waiver budget'));
            const gave = side(x.drops, t.rosterId, false).concat((x.draft_picks || []).filter(p => p.previous_owner_id === t.rosterId).map(p => item(pickText(lv, p), Values.pick(+p.season, p.round), false)))
                .concat((x.waiver_budget || []).filter(b => b.sender === t.rosterId).map(b => '$' + b.amount + ' waiver budget'));
            const others = (x.roster_ids || []).filter(r => r !== t.rosterId).map(r => (lv.byRoster[r] || { name: 'Team ' + r }).name);
            h += '<div class="trade"><div class="small muted">' + esc(x.status_updated ? new Date(x.status_updated).toLocaleDateString(undefined,
                { month: 'short', day: 'numeric', year: 'numeric' }) : '') + ' &middot; with ' + esc(others.join(', ')) + '</div>' +
                '<div><b>Got:</b> ' + esc(got.join(', ') || 'nothing') + '</div><div><b>Gave:</b> ' + esc(gave.join(', ') || 'nothing') + '</div>' +
                (V ? '<div class="tv"><span class="tag">Value now</span> got <b>' + gotV + '</b> &middot; gave <b>' + gaveV + '</b></div>' : '') + '</div>';
        });
        if (trades.length) h += '<p class="small muted">Trades as Sleeper records them for this level since the season’s league opened. ' +
            'The team in brackets is whose pick it was originally.' + (V ? ' The number after each player or pick is its value today on the ' + esc(V.label) +
            ' (superflex for quarterbacks, tight end premium for tight ends), not its value when the trade was made. A player not on the chart is 0; a pick uses the middle of its round.' : '') + '</p>';
        return { html: h, after: () => {
            document.querySelectorAll('[data-jump]').forEach(b => { b.onclick = () => {
                const el = document.getElementById(b.dataset.jump);
                if (el && el.scrollIntoView) el.scrollIntoView();
            }; });
        } };
    }

    // ---------- Projections beside the scores ----------
    // The score is drawn straight away; the projection is filled in after, so a slow projections feed never holds up a page.
    // Only for the week being played. While a team has not scored, its 0.00 gives way to the projection.
    const PROJ_NOTE = 'Projections are Sleeper\u2019s, scored with this level\u2019s settings: real points for finished players plus the projection for those still to play. Rough while a game is on.';
    const scoreBit = v => '<span class="sc' + (v > 0 ? '' : ' zero') + '">' + pts(v) + '</span>';
    const projBit = (wi, key, wk, rosterId, playerId) => (wi.phase === 'regular' || wi.phase === 'playoffs') && wk === wi.week
        ? '<small class="proj" data-proj="' + esc([key, wk, rosterId, playerId || ''].join(':')) + '"></small>' : '';
    async function fillProj() {
        const els = Array.from(document.querySelectorAll('[data-proj]'));
        const groups = {};
        els.forEach(e => { const a = e.getAttribute('data-proj').split(':'); (groups[a[0] + ':' + a[1]] = groups[a[0] + ':' + a[1]] || []).push([e, a]); });
        for (const k of Object.keys(groups)) {
            try {
                const l = cfg(k.split(':')[0]), wk = parseInt(k.split(':')[1], 10);
                const lv = await Sleeper.level(l);
                const [rows, pr] = await Promise.all([Sleeper.matchups(l.id, wk), Sleeper.projector(lv, wk)]);
                const by = {};
                (rows || []).forEach(m => { by[m.roster_id] = pr(m); });
                groups[k].forEach(([e, a]) => {
                    const p = by[a[2]];
                    if (!p || !document.body.contains(e)) return;
                    const v = a[3] ? p.by[a[3]] : (p.left > 0 ? p.total : undefined);
                    if (v === undefined) return;
                    e.textContent = 'proj ' + pts(v);
                    if (e.parentNode) e.parentNode.classList.add('has-proj');
                });
            } catch (err) { /* no projections: the scores stand on their own */ }
        }
    }

    // ---------- Game: both lineups side by side ----------
    async function game(key, weekArg, idArg) {
        const l = cfg(key), wk = parseInt(weekArg, 10), mid = parseInt(idArg, 10);
        if (!l || !(wk >= 1 && wk <= ITC.lastWeek)) return notFound();
        const [st, lv, rows, pl] = await Promise.all([Sleeper.state(), Sleeper.level(l), Sleeper.matchups(l.id, wk), Sleeper.players()]);
        const g = (rows || []).filter(m => m.matchup_id === mid).sort((a, b) => a.roster_id - b.roster_id);
        if (g.length !== 2) return notFound();
        const wi = weekInfo(st, lv.league);
        const ahead = wi.phase !== 'done' && wk > wi.week;
        const P = id => pl[id] || [!id || id === '0' ? 'Empty' : 'Player ' + id, '', ''];
        const T = g.map(m => lv.byRoster[m.roster_id] || { name: 'Team ' + m.roster_id, rosterId: m.roster_id, logo: '' });
        const slots = (lv.league.roster_positions || []).filter(s => s !== 'BN');
        const who = id => { const p = P(id); return '<b>' + esc(p[0]) + '</b><span class="pp">' + esc([p[1], p[2]].filter(Boolean).join(' · ')) + '</span>'; };
        const score = (m, id, i) => {
            if (ahead || !id || id === '0') return '';
            const v = m.starters_points && i != null && m.starters_points[i] != null ? m.starters_points[i] : (m.players_points || {})[id];
            return v == null ? '' : scoreBit(v);
        };
        const lead = i => !ahead && (g[i].points || 0) > (g[1 - i].points || 0);
        let h = '<p class="small"><a href="#levels/' + l.key + '/' + wk + '">&larr; ' + esc(lv.name) + ', week ' + wk + '</a></p><div class="versus">' +
            g.map((m, i) => '<div class="vs' + (lead(i) ? ' lead' : '') + '">' + logo(T[i], true) + '<a href="#team/' + l.key + '/' + T[i].rosterId + '">' +
                esc(T[i].name) + '</a><span class="total">' + (ahead ? '' : scoreBit(m.points) + projBit(wi, l.key, wk, m.roster_id)) + '</span></div>').join('') + '</div>';
        const total = (g[0].points || 0) + (g[1].points || 0);
        if (!ahead && total > 0)
            h += '<div class="share" role="img" aria-label="Share of the points scored">' + g.map((m, i) => '<span class="seg' + (lead(i) ? ' on' : '') +
                '" style="flex:' + Math.max(m.points || 0, 0.01) + '" title="' + esc(T[i].name) + ': ' + pts(m.points) + ' (' +
                Math.round(100 * (m.points || 0) / total) + '% of the points)"></span>').join('') + '</div>';
        const S = g.map(m => m.starters || []);
        h += '<h2>Starters</h2><div class="scroll"><table class="lineup"><tbody>';
        for (let i = 0; i < Math.max(S[0].length, S[1].length); i++)
            h += '<tr><td class="pl">' + who(S[0][i]) + '</td><td class="num">' + score(g[0], S[0][i], i) + projBit(wi, l.key, wk, g[0].roster_id, S[0][i]) + '</td><td class="slot">' + esc(slotName(slots[i])) +
                '</td><td class="num">' + score(g[1], S[1][i], i) + projBit(wi, l.key, wk, g[1].roster_id, S[1][i]) + '</td><td class="pl">' + who(S[1][i]) + '</td></tr>';
        h += '</tbody></table></div>';
        g.forEach((m, i) => {
            const bench = (m.players || []).filter(id => S[i].indexOf(id) < 0)
                .sort((a, b) => ((m.players_points || {})[b] || 0) - ((m.players_points || {})[a] || 0));
            h += '<details><summary>' + esc(T[i].name) + ' bench</summary><div class="scroll"><table><tbody>' + bench.map(id =>
                '<tr><td class="pl">' + who(id) + '</td><td class="num">' + score(m, id, null) + '</td></tr>').join('') + '</tbody></table></div></details>';
        });
        h += '<p class="small muted">' + (ahead ? 'Not played yet. Lineups as they are set right now.' : 'Scores as Sleeper has them right now.') + (wk === wi.week ? ' ' + PROJ_NOTE : '') + '</p>';
        return h;
    }

    // ---------- This Week: the write-ups from the league database ----------
    // Every post, weekly write-up or message, is signed by the Clerk on behalf of the Office of the Commissioner (commissioner, 2026-12-08).
    const SIGNED = '<p class="signed">The League Clerk<br><span class="small muted">Office of the Commissioner</span></p>';
    const INTRO = 'A weekly write-up of what happened across all three levels.';
    const isNum = s => /^[+\-−]?[\d,]*\.?\d+%?$/.test(s);
    function feedSection(s, tag) {
        let h = s.heading ? '<' + (tag || 'h2') + '>' + esc(s.heading) + '</' + (tag || 'h2') + '>' : '';
        if (s.ai) h += '<p class="tag">Written by the League Clerk (AI) from the week\u2019s numbers</p>';
        if (s.kind === 'text') h += s.body.split(/\n\s*\n/).map(p => '<p>' + esc(p.trim()) + '</p>').join('');
        if (s.kind === 'list') h += '<ul>' + s.items.map(i => '<li>' + esc(i) + '</li>').join('') + '</ul>';
        if (s.kind === 'table') {
            const num = s.columns.map((c, i) => s.rows.some(r => r[i]) && s.rows.every(r => !r[i] || isNum(r[i])));
            const cls = i => (num[i] ? ' class="num"' : '');
            h += '<div class="scroll"><table><thead><tr>' + s.columns.map((c, i) => '<th' + cls(i) + '>' + esc(c) + '</th>').join('') +
                '</tr></thead><tbody>' + s.rows.map(r => '<tr>' + r.map((c, i) => '<td' + cls(i) + '>' + esc(c) + '</td>').join('') +
                '</tr>').join('') + '</tbody></table></div>';
        }
        if (s.note) h += '<p class="small muted">' + esc(s.note) + '</p>';
        return h;
    }
    async function week(arg) {
        let posts;
        try { posts = await Feed.posts(); }
        catch (e) {
            return '<h1>This Week</h1><p class="lede">' + INTRO + '</p><div class="note">The write-up is not available right now.</div>' +
                '<p class="small muted">' + esc(e && e.message) + '</p>';
        }
        if (!posts.length)
            return '<h1>This Week</h1><p class="lede">' + INTRO + '</p><div class="note">No write-up has been posted yet.</div>';
        const p = posts.find(x => x.id === arg) || posts[0];
        const when = p.posted ? ' Posted ' + new Date(p.posted).toLocaleDateString(undefined,
            { weekday: 'long', month: 'long', day: 'numeric' }) + '.' : '';
        let h = '<h1>' + esc(p.title) + '</h1><p class="lede">' + esc(p.label) + '.' + esc(when) + '</p>';
        if (posts.length > 1)
            h += '<p><label>Earlier write-ups <select id="post">' + posts.map(x => '<option value="' + esc(x.id) + '"' +
                (x === p ? ' selected' : '') + '>' + esc(x.label) + '</option>').join('') + '</select></label></p>';
        h += p.sections.map(s => feedSection(s)).join('') + SIGNED;
        return { html: h, after: () => {
            const sel = document.getElementById('post');
            if (sel) sel.onchange = () => { location.hash = 'week/' + sel.value; };
        } };
    }

    // ---------- League Office: the commissioner's messages (documents come in step 5) ----------
    const dayText = ms => (ms ? new Date(ms).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : '');
    function seenUpdate() { try { return +localStorage.getItem('itc:seen') || 0; } catch (e) { return 0; } }
    async function unread() {
        try { const ups = await Feed.updates(); return ups.length && ups[0].posted > seenUpdate() ? ups[0] : null; }
        catch (e) { return null; }
    }
    const OFFICE = [['', 'Messages'], ['constitution', 'Constitution'], ['changelog', 'Change log'], ['records', 'Records']];
    async function office(sub, anchor) {
        const tab = OFFICE.some(t => t[0] === sub) ? sub : '';
        let h = '<h1>League Office</h1><div class="tabs">' + OFFICE.map(t => '<a href="#office' + (t[0] ? '/' + t[0] : '') + '"' +
            (t[0] === tab ? ' class="on"' : '') + '>' + t[1] + '</a>').join('') + '</div>';
        if (tab) {
            h += await Docs[tab]();
            return { html: h, after: () => {
                const el = anchor && document.getElementById(anchor);
                if (el && el.scrollIntoView) el.scrollIntoView();
            } };
        }
        let ups = [];
        try { ups = await Feed.updates(); } catch (e) { /* folder not open yet, or database down */ }
        h += '<h2>From the Office of the Commissioner</h2>';
        if (!ups.length) h += '<p class="muted">No messages yet.</p>';
        ups.forEach(u => {
            h += '<article class="msg"><h3>' + esc(u.title) + '</h3><p class="small muted">' + esc(dayText(u.posted)) + '</p>' +
                u.sections.map(s => feedSection(s, 'h4')).join('') + SIGNED + '</article>';
        });
        return { html: h, after: () => {
            if (ups.length) { try { localStorage.setItem('itc:seen', String(ups[0].posted)); } catch (e) { /* ignore */ } }
        } };
    }

    // ---------- Ticker: this week's scores, the newest message and write-up ----------
    async function ticker() {
        const bar = document.getElementById('ticker');
        if (!bar) return;
        const items = [];
        const [u, ps] = await Promise.all([unread(), Feed.posts().catch(() => [])]);
        if (u) items.push(['Office of the Commissioner: ' + u.title, '#office']);
        if (ps.length) items.push(['Write-up: ' + ps[0].title, '#week']);
        try {
            const [st, lvs] = await Promise.all([Sleeper.state(), Promise.all(ITC.levels.map(Sleeper.level))]);
            const wi = weekInfo(st, lvs[0].league);
            if (wi.phase === 'regular' || wi.phase === 'playoffs') {
                const weeks = await Promise.all(lvs.map(lv => Sleeper.matchups(lv.id, wi.week)));
                const prs = await Promise.all(lvs.map(lv => Sleeper.projector(lv, wi.week).catch(() => null)));
                lvs.forEach((lv, i) => pairUp(weeks[i]).forEach(g => {
                    // Before a team has scored, the ticker shows its projection in place of 0.00.
                    const num = m => { const p = !(m.points > 0) && prs[i] ? prs[i](m) : null; return p && p.left > 0 ? 'proj ' + pts(p.total) : pts(m.points); };
                    const side = m => ((lv.byRoster[m.roster_id] || {}).name || 'Team ' + m.roster_id) + ' ' + num(m);
                    items.push([lv.name + ', week ' + wi.week + ': ' + side(g[0]) + ', ' + side(g[1]), '#game/' + lv.key + '/' + wi.week + '/' + g[0].matchup_id, lv.key]);
                }));
            }
        } catch (e) { /* no scores: show what we have */ }
        if (!items.length) { bar.hidden = true; return; }
        const run = items.map((i, n) => '<a href="' + esc(i[1]) + '">' + (i[2] ? dot(i[2]) : '') + esc(i[0]) + '</a><span class="sep">' + (window.ITC_EGGS || typeof ITC_EGGS !== 'undefined' ? ITC_EGGS[n % ITC_EGGS.length] : '&bull;') + '</span>').join('');
        bar.innerHTML = '<div class="track" style="animation-duration:' + Math.max(30, items.length * 7) + 's"><span>' + run +
            '</span><span class="dup" aria-hidden="true">' + run + '</span></div>';
        bar.hidden = false;
    }

    // ---------- Rankings ----------
    const RTABS = on => '<div class="tabs"><a' + (on === 'dynasty' ? ' class="on"' : '') + ' href="#rankings">Dynasty Rankings</a><a' +
        (on === 'power' ? ' class="on"' : '') + ' href="#rankings/power">Power Rankings</a></div>';
    async function rankings(sub, lvl, list) {
        if (sub === 'power') return power(lvl, list);
        return '<h1>Rankings</h1>' + RTABS('dynasty') + await Docs.rankings(await inSeason().catch(() => ''));
    }

    // ---------- Dynasty Rankings: the in-season number ----------
    // The official score is the workbook's, set at the start of the season. This shows the same calculation with this
    // season's Top Level results added as they are locked in (commissioner, 2026-12-09). Same divisor as the official score.
    // Added here: wins and losses, Make Playoffs, Division Win or bye, and once the regular season is over the two points
    // titles and Bottom 4 (seeds 9 to 12). Points values are read from the workbook's Scoring sheet, not typed here.
    // Everything decided in the playoffs is added by the Clerk at season end, on the commissioner's approval.
    async function inSeason() {
        const d = await Docs.load('rankings');
        const sheet = d.sheets.Rankings, head = sheet[1] || [];
        const col = name => head.findIndex(c => String(c).toLowerCase().indexOf(name) === 0);
        const C = { score: col('dynasty ranking score'), pct: col('win %'), W: col('wins'), L: col('losses'), n: col('seasons in top level'), on: col('1 in top level') };
        if (Object.keys(C).some(k => C[k] < 0)) return '';
        const val = label => { const r = (d.sheets.Scoring || []).find(x => String(x[0]).toLowerCase().indexOf(label) === 0); return r ? parseFloat(r[1]) : NaN; };
        const V = { playoffs: val('make playoffs'), division: val('division win'), first: val('point leader'), second: val('second in points'), bottom: val('bottom 4') };
        if (Object.keys(V).some(k => isNaN(V[k]))) return '';
        const [st, lv] = await Promise.all([Sleeper.state(), Sleeper.level(ITC.levels[0])]);
        const season = String(lv.league.season);
        // Only while the workbook still holds this season's starting numbers. Once the Clerk enters the final ones, this goes away.
        if (String(st.season) !== season || String(sheet[0][0] || '').indexOf('Start of ' + season) < 0) return '';
        const wi = weekInfo(st, lv.league);
        if (wi.phase === 'pre') return '';
        const lastReg = wi.playoffStart - 1, N = (lv.league.settings && lv.league.settings.playoff_teams) || 6;
        const final = wi.phase === 'done' || wi.week > lastReg;
        const T = lv.teams.map(t => ({ t, max: t.wins + (final ? 0 : Math.max(0, lastReg - (t.wins + t.losses + t.ties))) }));
        const flags = {};
        T.forEach(x => { flags[x.t.rosterId] = {}; });
        const divs = Array.from(new Set(T.map(x => x.t.division))).filter(Boolean);
        const byRecord = (a, b) => b.t.wins - a.t.wins || b.t.pf - a.t.pf;
        if (final) {
            // Seeded the way Sleeper does it (division winners, record, points), with the top-scorer fail-safe, as in the weekly write-up.
            const winners = divs.map(dv => T.filter(x => x.t.division === dv).sort(byRecord)[0]).sort(byRecord);
            let seeded = winners.concat(T.filter(x => winners.indexOf(x) < 0).sort(byRecord));
            const byPts = T.slice().sort((a, b) => b.t.pf - a.t.pf);
            if (seeded.indexOf(byPts[0]) >= N) { seeded = seeded.filter(x => x !== byPts[0]); seeded.splice(N - 1, 0, byPts[0]); }
            seeded.slice(0, N).forEach(x => { flags[x.t.rosterId].playoffs = true; });
            winners.forEach(x => { flags[x.t.rosterId].division = true; });
            const out = seeded.slice(N), s8 = out.slice(1).sort((a, b) => b.t.pf - a.t.pf)[0];
            out.forEach((x, i) => { if (i > 0 && x !== s8) flags[x.t.rosterId].bottom = true; });
            if (byPts[0]) flags[byPts[0].t.rosterId].first = true;
            if (byPts[1]) flags[byPts[1].t.rosterId].second = true;
        } else {
            // Before the regular season ends, only what can no longer change on wins alone. A tie on wins is settled by points, so it is not locked.
            const leader = T.slice().sort((a, b) => b.t.pf - a.t.pf)[0];
            T.forEach(me => {
                const f = flags[me.t.rosterId];
                f.division = !!me.t.division && T.every(x => x === me || x.t.division !== me.t.division || x.max < me.t.wins);
                const ahead = T.filter(x => x !== me && x.max >= me.t.wins);
                let taken = ahead.length;
                divs.forEach(dv => { if (dv !== me.t.division && !ahead.some(x => x.t.division === dv)) taken++; });   // that division's winner still takes a place
                if (leader !== me && ahead.indexOf(leader) < 0) taken++;                                              // the top scorer could still take the last place
                f.playoffs = f.division || taken <= N - 1;
            });
        }
        const key = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
        const rows = [];
        sheet.slice(2).forEach(r => {
            const score = parseFloat(r[C.score]);
            if (!r[0] || isNaN(score) || String(r[C.on]) !== '1') return;
            const k = key(r[0]);
            const x = T.find(y => key(y.t.name) === k) || T.find(y => key(y.t.name).indexOf(k) >= 0 || k.indexOf(key(y.t.name)) >= 0);
            if (!x) return;
            const f = flags[x.t.rosterId], t = x.t;
            const W = (parseFloat(r[C.W]) || 0) + t.wins, L = (parseFloat(r[C.L]) || 0) + t.losses;
            const pctNew = W + L ? Math.round(100 * W / (W + L)) : 0, pctOld = parseFloat(r[C.pct]) || 0;
            const add = (f.playoffs ? V.playoffs : 0) + (f.division ? V.division : 0) + (f.first ? V.first : 0) + (f.second ? V.second : 0) + (f.bottom ? V.bottom : 0);
            const div = Math.max(parseFloat(r[C.n]) || 0, 3);
            const bits = [t.wins + '-' + t.losses + (t.ties ? '-' + t.ties : '')];
            const plus = v => (v > 0 ? '+' : '−') + Math.abs(v);
            if (f.playoffs) bits.push('Playoffs ' + plus(V.playoffs));
            if (f.division) bits.push('Division or bye ' + plus(V.division));
            if (f.first) bits.push('Point leader ' + plus(V.first));
            if (f.second) bits.push('Second in points ' + plus(V.second));
            if (f.bottom) bits.push('Bottom 4 ' + plus(V.bottom));
            rows.push({ t, start: score, now: score + add / div + (pctNew - pctOld), bits });
        });
        if (!rows.length) return '';
        rows.sort((a, b) => b.now - a.now);
        const num = v => (Math.round(v * 100) / 100).toFixed(2);
        const chg = v => { const c = Math.round(v * 100) / 100; return c === 0 ? '0.00' : (c > 0 ? '+' : '−') + Math.abs(c).toFixed(2); };
        let h = '<h2>' + esc(season) + ' in season</h2><p class="small muted">Not official yet. The starting score is set on day one of the season and decides the draft. ' +
            'This is the same calculation with this season’s results added as they are locked in. A new season joins the average before it has results, ' +
            'which is why a long-standing team starts a year below where it finished the last one.</p><div class="scroll"><table class="inseason"><thead><tr><th></th><th>Team</th>' +
            '<th class="num">Start of season</th><th class="num">In season</th><th class="num">Change</th><th>This season so far</th></tr></thead><tbody>';
        rows.forEach((x, i) => {
            h += '<tr><td class="rank">' + (i + 1) + '</td><td>' + teamCell(lv, x.t) + '</td><td class="num">' + num(x.start) + '</td><td class="num"><b>' + num(x.now) +
                '</b></td><td class="num">' + chg(x.now - x.start) + '</td><td class="small">' + esc(x.bits.join(' · ')) + '</td></tr>';
        });
        h += '</tbody></table></div><p class="small muted">' + (final ? 'Regular season complete. ' : 'Through week ' + Math.max(wi.week - 1, 0) +
            '. The two points titles and Bottom 4 (seeds 9 to 12) go in when the regular season ends. ') +
            'Playoff results, relegation, last in points and records are added at the end of the season, on the commissioner’s approval. Teams outside the Top Level keep their starting score.</p>';
        return h;
    }

    // ---------- Power rankings (build spec, section 5). Every figure is worked out here from Sleeper and the trade chart. ----------
    const ELIG = { QB: ['QB'], RB: ['RB'], WR: ['WR'], TE: ['TE'], K: ['K'], DEF: ['DEF'], REC_FLEX: ['WR', 'TE'], WRRB_FLEX: ['RB', 'WR'],
        FLEX: ['RB', 'WR', 'TE'], SUPER_FLEX: ['QB', 'RB', 'WR', 'TE'] };
    function bestLineup(m, slots, pl) {
        // The most points this roster could have scored that week: one-position slots first, then W/T, FLEX, SFLX.
        const pool = (m.players || []).map(id => ({ pos: (pl[id] || [])[1] || '', pts: +((m.players_points || {})[id]) || 0 })).sort((a, b) => b.pts - a.pts);
        const order = slots.filter(x => ELIG[x]).sort((a, b) => ELIG[a].length - ELIG[b].length);
        let sum = 0;
        order.forEach(slot => {
            const i = pool.findIndex(p => ELIG[slot].indexOf(p.pos) >= 0);
            if (i >= 0) { sum += pool[i].pts; pool.splice(i, 1); }
        });
        return sum;
    }
    const PLISTS = [['power', 'Power Ranking', 'Results so far'], ['roster', 'Roster Score', 'What the roster could do'], ['adjusted', 'Adjusted Potential', 'The two combined']];
    async function power(keyArg, listArg) {
        const l = cfg(keyArg) || ITC.levels[0], list = PLISTS.some(p => p[0] === listArg) ? listArg : 'power';
        const [st, lv, pl, traded, V] = await Promise.all([Sleeper.state(), Sleeper.level(l), Sleeper.players(),
            Sleeper.tradedPicks(l.id).catch(() => []), Values.load().catch(() => null)]);
        const wi = weekInfo(st, lv.league), lastReg = wi.playoffStart - 1;
        const done = wi.phase === 'done' ? lastReg : wi.phase === 'pre' ? 0 : Math.min(wi.week - 1, lastReg);
        let h = '<h1>Rankings</h1>' + RTABS('power') + '<h2>Power Rankings</h2><div class="tabs">' + ITC.levels.map(x => '<a' + (x.key === l.key ? ' class="on"' : '') +
            ' href="#rankings/power/' + x.key + '/' + list + '">' + dot(x.key) + esc(x.name) + '</a>').join('') + '</div>';
        if (done < 1) return h + '<div class="note">The power rankings start once the first week is in the books.</div>';
        const weeks = await Promise.all(Array.from({ length: done }, (_, i) => Sleeper.matchups(l.id, i + 1, true).catch(() => [])));
        const slots = (lv.league.roster_positions || []).filter(x => x !== 'BN');
        const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
        const D = {};
        lv.teams.forEach(t => { D[t.rosterId] = { t, pts: [], max: [], apW: 0, apG: 0 }; });
        weeks.forEach(rows => {
            const played = rows.filter(m => m.matchup_id != null && D[m.roster_id]);
            played.forEach(m => {
                const d = D[m.roster_id];
                d.pts.push(m.points || 0); d.max.push(bestLineup(m, slots, pl));
                played.forEach(o => { if (o !== m) { d.apG++; d.apW += m.points > o.points ? 1 : m.points === o.points ? 0.5 : 0; } });
            });
        });
        const rows = lv.teams.map(t => {
            const d = D[t.rosterId], g = t.wins + t.losses + t.ties;
            return { t, blend: 0.7 * mean(d.pts) + 0.3 * mean(d.pts.slice(-3)), recIdx: g ? ((t.wins + 0.5 * t.ties) / g) / 0.5 * 100 : 100,
                apIdx: d.apG ? (d.apW / d.apG) / 0.5 * 100 : 100, ap: d.apW + '-' + (d.apG - d.apW), maxAvg: mean(d.max),
                value: V ? t.players.reduce((x, id) => x + V.of(id), 0) : 0,
                picks: ownedPicks(lv, traded, t.rosterId).reduce((x, p) => x + ({ 1: 6, 2: 4, 3: 2 }[p.round] || 0), 0) };
        });
        const idx = (r, k, avg) => (avg ? r[k] / avg * 100 : 100);
        const A = { blend: mean(rows.map(r => r.blend)), maxAvg: mean(rows.map(r => r.maxAvg)), value: mean(rows.map(r => r.value)), picks: mean(rows.map(r => r.picks)) };
        rows.forEach(r => {
            r.power = 0.25 * r.recIdx + 0.25 * r.apIdx + 0.5 * idx(r, 'blend', A.blend);
            r.roster = V ? 0.5 * idx(r, 'maxAvg', A.maxAvg) + 0.4 * idx(r, 'value', A.value) + 0.1 * idx(r, 'picks', A.picks) : null;
            r.adjusted = r.roster === null ? null : (2 * r.power + r.roster) / 3;
        });
        const shown = list !== 'power' && !V ? 'power' : list;
        rows.sort((a, b) => b[shown] - a[shown]);
        const meta = PLISTS.find(p => p[0] === shown), top = rows[0][shown] || 1, f1 = n => (n === null ? '–' : n.toFixed(1));
        h += '<div class="tabs sub">' + PLISTS.map(p => '<a' + (p[0] === shown ? ' class="on"' : '') + ' href="#rankings/power/' + l.key + '/' + p[0] + '">' + p[1] + '</a>').join('') + '</div>';
        h += '<p class="lede">' + esc(meta[2]) + '. 100 is an average team in this level. Through week ' + done + ' of the regular season.</p>';
        if (!V) h += '<div class="note">The trade value chart could not be read just now, so the Roster Score and Adjusted Potential are not shown.</div>';
        h += '<div class="podium">' + rows.slice(0, 3).map((r, i) => '<div class="pod plain p' + (i + 1) + '"><span class="pr">' + (i + 1) + '</span>' + logo(r.t, true) +
            '<span class="pn"><a href="#team/' + l.key + '/' + r.t.rosterId + '">' + esc(r.t.name) + '</a></span><b class="ps">' + f1(r[shown]) + '</b><span class="pm">' +
            record(r.t) + ' &middot; all-play ' + esc(r.ap) + '</span></div>').join('') + '</div>';
        const th = (k, label) => '<th class="num' + (k === shown ? ' sel' : '') + '">' + label + '</th>';
        h += '<div class="scroll"><table class="dyn"><thead><tr><th></th><th>Team</th><th>' + esc(meta[1]) + '</th>' + PLISTS.filter(p => p[0] !== shown).map(p => th(p[0], p[1])).join('') +
            '<th class="num">W-L</th><th class="num opt">All-play</th><th class="num opt">Avg</th><th class="num opt">Best lineup avg</th><th class="num opt">Roster value</th><th class="num opt">Picks</th></tr></thead><tbody>';
        rows.forEach((r, i) => {
            h += '<tr><td class="rank">' + (i + 1) + '</td><td>' + teamCell(lv, r.t) + '</td><td class="sc"><b>' + f1(r[shown]) + '</b><span class="bar"><i style="width:' +
                Math.max(0, Math.min(100, r[shown] / top * 100)).toFixed(1) + '%"></i></span></td>' + PLISTS.filter(p => p[0] !== shown).map(p => '<td class="num">' + f1(r[p[0]]) + '</td>').join('') +
                '<td class="num">' + record(r.t) + '</td><td class="num opt">' + esc(r.ap) + '</td><td class="num opt">' + pts(mean(D[r.t.rosterId].pts)) + '</td><td class="num opt">' + pts(r.maxAvg) +
                '</td><td class="num opt">' + (V ? r.value : '–') + '</td><td class="num opt">' + r.picks + '</td></tr>';
        });
        h += '</tbody></table></div><details><summary>How these are worked out</summary>' +
            '<p><b>Power Ranking</b> (results): a quarter record, a quarter all-play record (your score against every team every week), half scoring against the level’s average, ' +
            'where scoring is 70% season average and 30% the last three weeks.</p>' +
            '<p><b>Roster Score</b> (potential): half best-lineup points (the most your roster could have scored each week), 40% the trade value of everyone on the roster, ' +
            '10% draft picks owned for ' + ITC.pickSeasons.join(', ') + ' (6, 4 and 2 for rounds 1, 2 and 3).</p>' +
            '<p><b>Adjusted Potential</b>: two thirds Power Ranking, one third Roster Score.</p>' +
            '<p class="small muted">Each part is the team’s figure divided by the level’s average, times 100. Regular-season weeks only. Scores and rosters are from Sleeper' +
            (V ? '; player values are from the ' + esc(V.label) + ' (superflex for quarterbacks, tight end premium for tight ends; not on the chart is 0)' : '') +
            '. These are not the Dynasty Rankings, which are the league’s official standings.</p></details>';
        return h;
    }

    // ---------- Parts not built yet ----------
    function soon(title, lede, items) {
        return '<h1>' + esc(title) + '</h1><p class="lede">' + esc(lede) + '</p><div class="note">Coming soon.</div>' +
            '<ul class="soon">' + items.map(i => '<li>' + esc(i) + '</li>').join('') + '</ul>';
    }
    const pages = {};
    const notFound = () => '<h1>Page not found</h1><p><a href="#home">Back to the home page</a></p>' +
        (typeof ITC_EGGS !== 'undefined' ? '<p class="eggs" title="Champions past">' + ITC_EGGS.join('') + '</p>' : '');

    // ---------- Router ----------
    let turn = 0;
    async function route() {
        const parts = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
        const page = parts[0] || 'home';
        const nav = page === 'team' || page === 'game' ? 'levels' : page;
        document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.nav === nav));
        const mine = ++turn;
        main.innerHTML = '<div aria-label="Loading"><div class="sk h"></div><div class="sk box"></div><div class="sk"></div><div class="sk"></div><div class="sk w60"></div></div>';
        try {
            let out;
            if (page === 'home') out = await home();
            else if (page === 'levels') out = await levels(parts[1], parts[2]);
            else if (page === 'team') out = await team(parts[1], parts[2]);
            else if (page === 'game') out = await game(parts[1], parts[2], parts[3]);
            else if (page === 'week') out = await week(parts[1]);
            else if (page === 'office') out = await office(parts[1], parts[2]);
            else if (page === 'rankings') out = await rankings(parts[1], parts[2], parts[3]);
            else if (page === 'offseason') out = await Offseason.page(parts[1], parts[2]);
            else if (pages[page]) out = pages[page]();
            else out = notFound();
            if (mine !== turn) return;
            const paint = () => {
                main.innerHTML = typeof out === 'string' ? out : out.html;
                fillProj();
                window.scrollTo(0, 0);
                if (out && out.after) out.after();
            };
            // A short cross-fade between pages where the browser can do it and the visitor has not asked for less motion.
            const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (document.startViewTransition && !calm) document.startViewTransition(paint); else paint();
            unread().then(u => {
                const a = document.querySelector('#nav a[data-nav="office"]');
                if (a) a.classList.toggle('new', !!u);
            });
            const stamp = document.getElementById('loaded');
            if (stamp) stamp.textContent = 'Loaded ' + new Date().toLocaleString() + '.';
        } catch (e) {
            if (mine !== turn) return;
            main.innerHTML = '<h1>This page did not load</h1><p>Check your connection and try again.</p><p><button class="retry" id="retry">Try again</button></p>' +
                '<p class="small muted">' + esc(e && e.message) + '</p>';
            const b = document.getElementById('retry');
            if (b) b.onclick = route;
            console.error(e);
        }
    }
    window.addEventListener('hashchange', route);
    route();
    ticker();

    // Light and dark. The page starts on the device's setting; the button's choice is remembered.
    const themeBtn = document.getElementById('theme');
    if (themeBtn) {
        const root = document.documentElement;
        const show = () => { themeBtn.textContent = root.getAttribute('data-theme') === 'dark' ? 'Light' : 'Dark'; };
        show();
        themeBtn.onclick = () => {
            const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
            root.setAttribute('data-theme', next);
            try { localStorage.setItem('itc:theme', next); } catch (e) { /* ignore */ }
            show();
        };
    }
})();
