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
        const { d, lv } = await load();
        let h = '<h1>Offseason</h1><p class="lede">Drops, tiers and the dispersal draft. These rules are for the Top Level only. ' +
            'They do not apply in the Mid League or The Cellar.</p>' + banner(d) +
            '<p class="cta"><a class="btn" href="#offseason/list">See the drop list</a></p>';

        h += '<h2>Where each team stands</h2><div class="scroll"><table><thead><tr><th>Team</th><th class="num">Top 100 players</th>' +
            '<th class="num">Points held</th><th>Too many good players</th></tr></thead><tbody>';
        lv.teams.map(t => ({ t, s: sheet(d, t) })).sort((a, b) => b.s.points - a.s.points || a.t.name.localeCompare(b.t.name)).forEach(x => {
            h += '<tr><td>' + teamLink(x.t) + '</td><td class="num">' + x.s.scoring.length + '</td><td class="num">' + x.s.points +
                '</td><td>' + (x.s.over.length ? esc(overText(x.s)) : '<span class="muted">No</span>') + '</td></tr>';
        });
        h += '</tbody></table></div><p class="small muted">Points held is what a team’s top 100 players are worth on this list. ' +
            'It is not what the team owes. Open a team for its full sheet.</p>';

        h += '<h2>Points each team must drop</h2><div class="scroll"><table><thead><tr><th>Season finish</th><th class="num">Points</th></tr></thead><tbody>' +
            d.owed.map(o => '<tr><td>' + esc(o[0]) + '</td><td class="num">' + o[1] + '</td></tr>').join('') + '</tbody></table></div>';
        h += '<h2>Order of events</h2><ol class="steps">' + d.order.map(o => '<li>' + esc(o[2]) + '</li>').join('') + '</ol>';
        h += '<p>The full rules: ' + con(d, d.a4, 'Amendment IV') + ' and ' + con(d, d.a5, 'Amendment V') + ' of the Constitution.</p>';
        h += '<h2>Still to come</h2><ul class="soon"><li>Pick points and buybacks</li><li>Set your drops</li><li>Dispersal pool</li><li>Draft room</li></ul>' + credit(d);
        return h;
    }

    // ---------- The list ----------
    async function list() {
        const { d, owner } = await load();
        const who = id => owner[id] ? teamLink(owner[id]) : '<span class="muted">Not on a Top Level team</span>';
        let h = '<p><a href="#offseason">&larr; Offseason</a></p><h1>Drop list</h1>' + banner(d);
        h += '<h2>Points by tier</h2><div class="scroll"><table><thead><tr><th>Tier</th><th>Ranks</th><th class="num">Points each</th></tr></thead><tbody>';
        d.scale.forEach((p, i) => {
            const rs = d.overall.filter(r => r[4] === i + 1);
            const last = i + 1 === d.lastTier ? Math.min(100, rs[rs.length - 1][0]) : rs[rs.length - 1][0];
            h += '<tr><td>Tier ' + (i + 1) + '</td><td>' + rs[0][0] + ' to ' + last + '</td><td class="num">' + p + '</td></tr>';
        });
        h += '</tbody></table></div><p class="small muted">Only the top 100 players carry points. The top 100 add up to ' + d.top100Total + ' points on this list.</p>';

        h += '<h2>The list</h2><div class="scroll"><table class="droplist"><thead><tr><th class="num">Rank</th><th>Player</th><th>Pos</th>' +
            '<th class="opt">NFL</th><th class="num">Points</th><th>Top Level team</th></tr></thead><tbody>';
        let tier = 0, cut = false;
        d.overall.forEach(r => {
            if (r[0] > 100 && !cut) { cut = true; h += '<tr class="tierrow"><td colspan="6">Outside the top 100: no points</td></tr>'; }
            else if (r[4] !== tier) h += '<tr class="tierrow"><td colspan="6">Tier ' + r[4] + '</td></tr>';
            tier = r[4];
            h += '<tr' + (r[6] ? '' : ' class="out"') + '><td class="num">' + r[0] + '</td><td><b>' + esc(r[1]) + '</b></td><td>' + esc(r[2]) +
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
        let h = '<p><a href="#offseason">&larr; Offseason</a></p><h1>' + esc(t.name) + '</h1><p class="lede">Offseason sheet. ' +
            '<a href="#team/top/' + t.rosterId + '">Team page</a></p>' + banner(d);
        h += '<div class="facts">' + fact('Top 100 players', s.scoring.length) + fact('Points held', s.points) +
            fact('Too many good players', s.over.length ? 'Yes' : 'No') + '</div>';

        h += '<h2>Your players on the list</h2>';
        if (!s.listed.length) h += '<p class="muted">No players in the posted tiers.</p>';
        else h += '<div class="scroll"><table><thead><tr><th class="num">Rank</th><th>Player</th><th>Pos</th><th class="num">Tier</th>' +
            '<th class="num">Points</th></tr></thead><tbody>' + s.listed.map(r => '<tr' + (r[6] ? '' : ' class="out"') + '><td class="num">' + r[0] +
            '</td><td><b>' + esc(r[1]) + '</b></td><td>' + esc(r[2]) + '</td><td class="num">' + r[4] + '</td><td class="num">' + (r[6] || '–') +
            '</td></tr>').join('') + '<tr class="sum"><td></td><td><b>Total</b></td><td></td><td></td><td class="num"><b>' + s.points +
            '</b></td></tr></tbody></table></div>';
        if (s.listed.some(r => !r[6])) h += '<p class="small muted">Players ranked below 100 carry no points.</p>';
        if (s.scoring.length < 8) h += '<div class="note"><p><b>Fewer than 8 on the list.</b> This team has ' + plural(s.scoring.length, 'player') +
            ' in the top 100. The Constitution has an exception for this:</p>' + rules(d.exceptions) + '</div>';

        h += '<h2>What you will owe</h2><p>Set by where you finish the season.</p><div class="scroll"><table><thead><tr><th>Season finish</th>' +
            '<th class="num">Points to drop</th></tr></thead><tbody>' + d.owed.map(o => '<tr><td>' + esc(o[0]) + '</td><td class="num">' + o[1] +
            '</td></tr>').join('') + '</tbody></table></div><p class="small muted">Picks returned to relegated teams can count toward this. ' +
            'That part of the sheet is not built yet.</p>';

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
        return Promise.resolve('<h1>Page not found</h1><p><a href="#offseason">Back to Offseason</a></p>');
    }
    return { page, sheet };
})();
