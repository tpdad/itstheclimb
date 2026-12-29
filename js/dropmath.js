// It's the Climb: the offseason sums (Amendments IV and V). Pure arithmetic, no page code, so it can be tested on its own.
// d = data/droplist.js. cfg = ITC.offseason. traded = Sleeper's traded picks. A pick is { season, round, orig, holder }.
const DropMath = (() => {
    'use strict';
    const pickPoints = (d, cfg, p) => +p.season === cfg.season ? (d.pickPoints[p.round] || 0) : d.pickPoints.later;
    const floorPoints = (d, rank) => { const t = d.floor.table.find(x => rank >= x[0] && rank <= x[1]); return t ? t[2] : 0; };
    const pickKey = p => 'pick-' + p.season + '-' + p.round + '-' + p.orig;
    const bySize = (d, cfg) => (a, b) => pickPoints(d, cfg, b) - pickPoints(d, cfg, a) || a.season - b.season || a.round - b.round || a.orig - b.orig;

    function moved(cfg, traded) {
        return (traded || []).map(p => ({ season: +p.season, round: +p.round, orig: +p.roster_id, holder: +p.owner_id }))
            .filter(p => p.season >= cfg.season && p.round <= 3 && p.orig !== p.holder);
    }
    const down = (cfg, r) => cfg.relegated.indexOf(+r) >= 0;

    // Everything about picks for the whole league.
    function picks(d, cfg, traded) {
        const all = moved(cfg, traded), sort = bySize(d, cfg);
        const returned = all.filter(p => down(cfg, p.orig)).sort((a, b) => a.holder - b.holder || sort(a, b));   // go back to the relegated team
        const buyable = all.filter(p => !down(cfg, p.orig) && down(cfg, p.holder)).sort((a, b) => a.orig - b.orig || sort(a, b));
        return { returned, buyable };
    }
    // One staying team: what it owes, what its returned picks are worth, and which of its own picks it must buy back.
    function team(d, cfg, traded, rid) {
        const pk = picks(d, cfg, traded), pts = p => pickPoints(d, cfg, p);
        const returned = pk.returned.filter(p => p.holder === +rid);
        const earned = returned.reduce((s, p) => s + pts(p), 0);
        let left = earned;
        const forced = [], open = [];
        pk.buyable.filter(p => p.orig === +rid).forEach(p => { if (pts(p) <= left) { left -= pts(p); forced.push(p); } else open.push(p); });
        const row = d.owed[cfg.finish[rid]] || ['', 0];
        return { finish: row[0], owes: row[1], returned, earned, forced, spent: earned - left, left, open, toDispersal: cfg.toDispersal.indexOf(+rid) >= 0 };
    }
    // Players a team can name, with their points. Fewer than 8 on the list: that many unlisted players can count as 1 point each.
    function values(d, playerIds) {
        const on = {}; d.overall.forEach(r => { on[r[5]] = r; });
        const listed = playerIds.map(String).filter(id => on[id] && on[id][6] > 0).sort((a, b) => on[a][0] - on[b][0]);
        const spare = Math.max(0, 8 - listed.length);
        return { listed, spare, row: id => on[id] || null, points: id => (on[id] ? on[id][6] : 0) };
    }
    // Checks one entry. Returns the totals and a list of plain-language problems (empty when it is good).
    function check(d, cfg, traded, rid, roster, e) {
        const t = team(d, cfg, traded, rid), v = values(d, roster), problems = [];
        const mine = new Set(roster.map(String)), ids = (e.players || []).map(String), buyIds = (e.buyPlayers || []).map(String), all = ids.concat(buyIds);
        if (new Set(all).size !== all.length) problems.push('A player can only be used once.');
        if (all.some(id => !mine.has(id))) problems.push('One of these players is not on the team any more.');
        const unlisted = all.filter(id => !v.points(id)).length;
        if (unlisted > v.spare) problems.push(v.spare ? 'Only ' + v.spare + ' unlisted player' + (v.spare === 1 ? '' : 's') + ' can count.' : 'Only players on the drop list count.');
        const worth = id => v.points(id) || 1;
        const use = Math.max(0, Math.min(t.left, Math.floor(+e.use || 0)));
        const players = ids.reduce((s, id) => s + worth(id), 0), total = players + use;
        if (total < t.owes) problems.push('You are ' + (t.owes - total) + ' short.');
        const buy = t.open.filter(p => (e.buy || []).indexOf(pickKey(p)) >= 0);
        const cost = buy.reduce((s, p) => s + pickPoints(d, cfg, p), 0), paid = buyIds.reduce((s, id) => s + worth(id), 0);
        if (paid < cost) problems.push('The buyback needs ' + (cost - paid) + ' more in players.');
        if (!buy.length && buyIds.length) problems.push('Choose the pick you are buying back.');
        return { team: t, use, players, total, buy, cost, paid, worth, problems };
    }
    // Newest good entry for each team. The username has to be that team's owner.
    function latest(rows, owners) {
        const out = {};
        rows.forEach(r => { const p = r.post;
            if (p.type !== 'drops' || !Array.isArray(p.players) || !owners[p.team]) return;
            if (String(p.user || '').toLowerCase() !== String(owners[p.team]).toLowerCase()) return;
            out[p.team] = { at: r.at, post: p }; });
        return out;
    }
    // The dispersal pool. rosters: { rosterId: [player ids] }, saved: latest() entries, info: id -> [name, pos, nfl].
    function pool(d, cfg, traded, rosters, saved, info) {
        const on = {}; d.overall.forEach(r => { on[r[5]] = r; });
        const items = [];
        const put = (id, from, how) => { const r = on[id], i = info(id) || [id, '', '']; items.push({ k: String(id), n: r ? r[1] : i[0], p: r ? r[2] : i[1], t: r ? r[3] : (i[2] || ''), r: r ? r[0] : 0, f: +from, h: how }); };
        const perTeam = cfg.relegated.map(rid => ({ rid, points: (rosters[rid] || []).reduce((s, id) => s + (on[id] ? floorPoints(d, on[id][0]) : 0), 0) }));
        cfg.relegated.forEach(rid => (rosters[rid] || []).forEach(id => put(id, rid, 'team')));
        const bought = {};
        let added = 0;
        Object.keys(rosters).map(Number).filter(rid => !down(cfg, rid)).forEach(rid => {
            const t = team(d, cfg, traded, rid), s = saved[rid], mine = new Set((rosters[rid] || []).map(String));
            t.forced.forEach(p => { bought[pickKey(p)] = true; });
            if (!s) return;
            const good = check(d, cfg, traded, rid, rosters[rid] || [], s.post).problems.length === 0;
            if (!good) return;
            if (t.toDispersal) s.post.players.forEach(id => { if (mine.has(String(id))) { put(id, rid, 'drop'); added += on[id] ? floorPoints(d, on[id][0]) : 0; } });
            (s.post.buyPlayers || []).forEach(id => { if (mine.has(String(id))) put(id, rid, 'buyback'); });
            (s.post.buy || []).forEach(k => { bought[k] = true; });
        });
        const extra = picks(d, cfg, traded).buyable.filter(p => !bought[pickKey(p)]);
        items.sort((a, b) => (a.r || 9999) - (b.r || 9999) || a.p.localeCompare(b.p) || a.n.localeCompare(b.n));
        const measured = perTeam.reduce((s, x) => s + x.points, 0), need = d.floor.perTeam * cfg.relegated.length;
        return { items, extra, perTeam, measured, need, added };
    }
    return { pickPoints, floorPoints, pickKey, picks, team, values, check, latest, pool };
})();
if (typeof module !== 'undefined') module.exports = DropMath;
