// It's the Climb: offseason pages for the Top Level (Amendments IV and V).
// The list and every rule number come from data/droplist.js, which tools/build_droplist.py makes
// from the FantasyPros pull and the Constitution. Rosters come from Sleeper as they stand right now.
// This file only adds up and counts. It makes no rulings.
const Offseason = (() => {
    'use strict';
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g,
        c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const day = iso => { const p = String(iso).split('-'); return MONTHS[+p[1] - 1] + ' ' + (+p[2]) + ', ' + p[0]; };
    const top = () => ITC.levels.find(l => l.key === 'top');
    const con = (d, id, text) => '<a href="#office/constitution/' + esc(id) + '">' + esc(text) + '</a>';
    const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

    async function load() {
        const [d, lv] = await Promise.all([Docs.load('droplist'), Sleeper.level(top())]);
        const owner = {};
        lv.teams.forEach(t => t.players.forEach(id => { owner[id] = t; }));
        return { d, lv, owner };
    }

    function banner(d) {
        if (d.status === 'locked')
            return '<p class="notice"><b>Locked list.</b> These are the tiers for the ' + esc(d.offseason) +
                ' offseason, as FantasyPros had them on ' + day(d.listUpdated) + '.</p>';
        return '<p class="notice"><b>Preview, not final.</b> These are possible ranks, as FantasyPros had them on ' + day(d.listUpdated) +
            '. The list locks on ' + day(d.lock) + ', and the locked list is the one that counts.</p>';
    }
    const credit = d => '<p class="small muted">Ranks and tiers are from the FantasyPros dynasty rankings (expert consensus), read on ' +
        day(d.pulled) + '. Points and rules are from ' + esc(d.constitution) + '. Rosters are from Sleeper as they stand now. Top Level only.</p>';
    const teamLink = t => '<a href="#offseason/team/' + t.rosterId + '">' + esc(t.name) + '</a>';
    const logo = (t, big) => t.logo ? '<img class="logo' + (big ? ' big' : '') + '" src="' + esc(t.logo) + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">'
        : '<span class="logo' + (big ? ' big' : '') + '"></span>';
    const teamCell = t => '<div class="team">' + logo(t) + teamLink(t) + '</div>';

    // What one team holds, counted from the list.
    function sheet(d, t) {
        const mine = new Set(t.players.map(String));
        const listed = d.overall.filter(r => mine.has(r[5]));
        const scoring = listed.filter(r => r[6] > 0);
        const points = scoring.reduce((s, r) => s + r[6], 0);
        const pos = {};
        Object.keys(d.pos).forEach(p => { pos[p] = d.pos[p].filter(r => mine.has(r[5])); });
        const over = [];
        d.tmgp.forEach(rule => rule.pos.forEach(p => {
            const n = (pos[p] || []).filter(r => r[4] <= rule.tier).length;
            if (n >= rule.count) over.push({ pos: p, n, rule });
        }));
        return { listed, scoring, points, pos, over };
    }
    const overText = s => {
        const by = {};
        s.over.forEach(o => { (by[o.pos] = by[o.pos] || []).push(o.n + ' in tier ' + o.rule.tier + (o.rule.tier > 1 ? ' or better' : '')); });
        return Object.keys(by).map(p => p + ': ' + by[p].join(', ')).join('; ');
    };
    const rules = lines => '<ul class="rules">' + lines.map(l => '<li class="in' + l[0] + '">' + esc(l[2]) + '</li>').join('') + '</ul>';

    // ---------- Offseason home ----------
    async function index() {
        const { d, lv } = await load(), x = await Drops.load(false), p = Drops.poolOf(x);
        let h = '<div class="banner"><img class="blogo" src="icons/logo.png" alt=""><div class="bn"><h1>Offseason</h1><div class="sub">Drops, tiers and the dispersal draft. ' +
            'Top Level only: these rules do not apply in the Mid League or The Cellar.</div></div></div>' + banner(d) +
            '<p class="cta"><a class="btn" href="#offseason/drops">Set your drops</a> <a class="btn" href="#offseason/draft">Draft room</a> <a class="btn ghost" href="#offseason/pool">Dispersal pool</a> <a class="btn ghost" href="#offseason/list">Drop list</a></p>';
        const maybe = ITC.offseason.maybe;
        h += Object.keys(maybe).map(r => '<div class="note"><p><b>Not settled yet.</b> ' + esc(maybe[r]) + '</p></div>').join('');
        h += '<h2>What each team owes</h2>' + Drops.owesTable(x);
        h += '<h2>The dispersal pool</h2><div class="facts"><div><span>Pool</span><b>' + p.measured + '</b></div><div><span>Floor</span><b>' + p.need + '</b></div><div><span>Short by</span><b>' + Math.max(0, p.need - p.measured) + '</b></div></div>' +
            (p.measured < p.need ? '<p>The pool is under the floor, so both Championship opponents put their drops into the dispersal draft. <a href="#offseason/pool">See the pool</a></p>' : '<p><a href="#offseason/pool">See the pool</a></p>');
        h += Drops.picksTables(x);

        const all = lv.teams.map(t => ({ t, s: sheet(d, t) })).sort((a, b) => b.s.points - a.s.points || a.t.name.localeCompare(b.t.name));
        const most = Math.max.apply(null, all.map(x => x.s.points).concat([1]));
        h += '<h2>Where each team stands</h2><div class="scroll"><table class="dyn"><thead><tr><th>Team</th><th>Points held</th><th class="num">Players on the list</th>' +
            '<th>Too many good players</th></tr></thead><tbody>';
        all.forEach(x => {
            h += '<tr><td>' + teamCell(x.t) + '</td><td class="sc"><b>' + x.s.points + '</b><span class="bar"><i style="width:' + (x.s.points / most * 100).toFixed(1) +
                '%"></i></span></td><td class="num">' + x.s.scoring.length + '</td><td>' + (x.s.over.length ? '<span class="tag hot">' + esc(overText(x.s)) + '</span>' : '<span class="muted">No</span>') + '</td></tr>';
        });
        h += '</tbody></table></div><p class="small muted">Points held is what a team’s players on the list are worth. ' +
            'It is not what the team owes. Open a team for its full sheet.</p>';

        h += '<h2>Points each team must drop</h2><div class="owed">' + d.owed.map(o => '<div class="ow"><b>' + o[1] + '</b><span>' + esc(o[0]) + '</span></div>').join('') + '</div>';
        h += '<h2>Order of events</h2><div class="stepsg">' + d.order.map((o, i) => '<div class="stepc"><span class="sn">' + (i + 1) + '</span><span>' + esc(o[2]) + '</span></div>').join('') + '</div>';
        h += '<p>The full rules: ' + con(d, d.a4, 'Amendment IV') + ' and ' + con(d, d.a5, 'Amendment V') + ' of the Constitution.</p>';
        return h + credit(d);
    }

    // ---------- The list ----------
    async function list() {
        const { d, owner } = await load();
        const down = t => ITC.offseason.relegated.indexOf(t.rosterId) >= 0;
        const who = id => !owner[id] ? '<span class="muted">Not on a Top Level team</span>' : down(owner[id]) ? '<b>Dispersal draft</b>' + (ITC.offseason.maybe[owner[id].rosterId] ? ' *' : '') : teamCell(owner[id]);
        const tint = id => !owner[id] ? '' : ' class="tm tm-' + (down(owner[id]) ? 0 : owner[id].rosterId) + '"';
        let h = '<p><a href="#offseason">&larr; Offseason</a></p><h1>Drop list</h1>' + banner(d);
        h += '<h2>Points by tier</h2><div class="scroll"><table><thead><tr><th>Tier</th><th>Ranks</th><th class="num">Points each</th></tr></thead><tbody>';
        d.scale.forEach((p, i) => {
            const rs = d.overall.filter(r => r[4] === i + 1);
            const last = rs[rs.length - 1][0];
            h += '<tr><td>Tier ' + (i + 1) + '</td><td>' + rs[0][0] + ' to ' + last + '</td><td class="num">' + p + '</td></tr>';
        });
        h += '</tbody></table></div><p class="small muted">Every player in a tier is worth the same, including those in the last tier who rank past 100. The top 100 add up to ' + d.top100Total + ' points on this list.</p>';

        h += '<h2>The list</h2><p class="small">Rows are colored by team. Gray players are on a relegated team and go into the dispersal draft.' + (Object.keys(ITC.offseason.maybe).length ? ' * ' + esc(Object.values(ITC.offseason.maybe).join(' ')) : '') + '</p><div class="scroll"><table class="droplist"><thead><tr><th class="num">Rank</th><th>Player</th><th>Pos</th>' +
            '<th class="opt">NFL</th><th class="num">Points</th><th>Top Level team</th></tr></thead><tbody>';
        let tier = 0;
        d.overall.forEach(r => {
            if (r[4] !== tier) h += '<tr class="tierrow"><td colspan="6">Tier ' + r[4] + '</td></tr>';
            tier = r[4];
            h += '<tr' + tint(r[5]) + '><td class="num">' + r[0] + '</td><td><b>' + esc(r[1]) + '</b></td><td>' + esc(r[2]) +
                '</td><td class="opt">' + esc(r[3]) + '</td><td class="num">' + (r[6] || '–') + '</td><td>' + who(r[5]) + '</td></tr>';
        });
        h += '</tbody></table></div>';

        h += '<h2>Position tiers</h2><p>Used for “too many good players” and compensatory picks (' + con(d, d.a5, 'Amendment V') + ').</p>';
        Object.keys(d.pos).forEach(p => {
            h += '<details><summary>' + p + '</summary><div class="scroll"><table><thead><tr><th>Tier</th><th>Player</th><th class="opt">NFL</th>' +
                '<th>Top Level team</th></tr></thead><tbody>' + d.pos[p].map(r => '<tr><td>' + r[4] + '</td><td><b>' + esc(r[1]) + '</b> <small class="muted">' +
                esc(r[2]) + '</small></td><td class="opt">' + esc(r[3]) + '</td><td>' + who(r[5]) + '</td></tr>').join('') + '</tbody></table></div></details>';
        });
        return h + credit(d);
    }

    // ---------- One team's sheet ----------
    async function team(rid) {
        const { d, lv } = await load();
        const t = lv.byRoster[parseInt(rid, 10)];
        if (!t) return '<h1>Page not found</h1><p><a href="#offseason">Back to Offseason</a></p>';
        const s = sheet(d, t);
        const fact = (k, v) => '<div><span>' + k + '</span><b>' + v + '</b></div>';
        let h = '<p><a href="#offseason">&larr; Offseason</a></p><div class="banner">' + logo(t, true) + '<div class="bn"><h1>' + esc(t.name) + '</h1><div class="sub">Offseason sheet &middot; ' +
            '<a href="#team/top/' + t.rosterId + '">Team page</a></div></div></div>' + banner(d);
        h += '<div class="facts">' + fact('Players on the list', s.scoring.length) + fact('Points held', s.points) +
            fact('Too many good players', s.over.length ? 'Yes' : 'No') + '</div>';

        h += '<h2>Your players on the list</h2>';
        if (!s.listed.length) h += '<p class="muted">No players in the posted tiers.</p>';
        else h += '<div class="scroll"><table><thead><tr><th class="num">Rank</th><th>Player</th><th>Pos</th><th class="num">Tier</th>' +
            '<th class="num">Points</th></tr></thead><tbody>' + s.listed.map(r => '<tr' + (r[6] ? '' : ' class="out"') + '><td class="num">' + r[0] +
            '</td><td><b>' + esc(r[1]) + '</b></td><td>' + esc(r[2]) + '</td><td class="num">' + r[4] + '</td><td class="num">' + (r[6] || '–') +
            '</td></tr>').join('') + '<tr class="sum"><td></td><td><b>Total</b></td><td></td><td></td><td class="num"><b>' + s.points +
            '</b></td></tr></tbody></table></div>';
        if (s.scoring.length < 8) h += '<div class="note"><p><b>Fewer than 8 on the list.</b> This team has ' + plural(s.scoring.length, 'player') +
            ' in the posted tiers. The Constitution has an exception for this:</p>' + rules(d.exceptions) + '</div>';

        const fin = ITC.offseason.finish[t.rosterId], isDown = ITC.offseason.relegated.indexOf(t.rosterId) >= 0;
        if (isDown) h += '<h2>Relegated</h2><p>This roster goes into the <a href="#offseason/pool">dispersal pool</a>.' + (ITC.offseason.maybe[t.rosterId] ? ' ' + esc(ITC.offseason.maybe[t.rosterId]) : '') + '</p>';
        else if (fin !== undefined) h += '<h2>What you owe</h2><p><b>' + d.owed[fin][1] + ' drop points</b> (' + esc(d.owed[fin][0]) + '), before your returned picks and buybacks are counted.</p><p><a class="btn" href="#offseason/drops">Set your drops</a></p>';
        else h += '<h2>What you will owe</h2><p>Set by where you finish the season.</p><div class="scroll"><table><thead><tr><th>Season finish</th>' +
            '<th class="num">Points to drop</th></tr></thead><tbody>' + d.owed.map(o => '<tr><td>' + esc(o[0]) + '</td><td class="num">' + o[1] +
            '</td></tr>').join('') + '</tbody></table></div>';

        h += '<h2>Too many good players</h2>';
        h += s.over.length ? '<p class="notice"><b>Over the line as the roster stands.</b> ' + esc(overText(s)) + '.</p>'
            : '<p>Not over the line at any position as the roster stands.</p>';
        h += '<div class="scroll"><table><thead><tr><th>Position</th>' + d.tmgp.map(r => '<th>' + esc(r.text.replace(/ RBs.*$/, '')) +
            '</th>').join('') + '</tr></thead><tbody>';
        Object.keys(d.pos).forEach(p => {
            h += '<tr><td><b>' + p + '</b></td>' + d.tmgp.map(r => {
                if (r.pos.indexOf(p) < 0) return '<td class="muted">–</td>';
                const got = s.pos[p].filter(x => x[4] <= r.tier);
                return '<td' + (got.length >= r.count ? ' class="hot"' : '') + '>' + got.length + ' of ' + r.count +
                    (got.length ? ' <small class="muted">' + esc(got.map(x => x[1]).join(', ')) + '</small>' : '') + '</td>';
            }).join('') + '</tr>';
        });
        h += '</tbody></table></div><p class="small muted">Each box shows how many you have against the number that puts you over. ' +
            'Counted per position on the position tier lists.</p>' + rules(d.tax);
        h += '<p>The full rules: ' + con(d, d.a4, 'Amendment IV') + ' and ' + con(d, d.a5, 'Amendment V') + ' of the Constitution.</p>';
        return h + credit(d);
    }

    function page(sub, arg) {
        if (!sub) return index();
        if (sub === 'list') return list();
        if (sub === 'team') return team(arg);
        if (sub === 'drops') return Drops.page();
        if (sub === 'pool') return Drops.poolPage();
        if (sub === 'draft') return Draft.page(arg);
        return Promise.resolve('<h1>Page not found</h1><p><a href="#offseason">Back to Offseason</a></p>');
    }
    return { page, sheet };
})();
