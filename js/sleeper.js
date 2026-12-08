// It's the Climb: reads live data from Sleeper in the visitor's browser.
// Read-only. No keys. Nothing here is an official league record.
const Sleeper = (() => {
    'use strict';
    const BASE = 'https://api.sleeper.app/v1';
    const MIN = 60 * 1000;
    const mem = {};

    async function get(path, ttl) {
        const key = 'itc:' + path;
        const now = Date.now();
        if (mem[key] && now - mem[key].t < ttl) return mem[key].d;
        try {
            const hit = JSON.parse(sessionStorage.getItem(key) || 'null');
            if (hit && now - hit.t < ttl) { mem[key] = hit; return hit.d; }
        } catch (e) { /* storage off or full: carry on */ }
        const res = await fetch(BASE + path);
        if (!res.ok) throw new Error('Sleeper answered ' + res.status);
        const d = await res.json();
        mem[key] = { t: now, d };
        try { sessionStorage.setItem(key, JSON.stringify(mem[key])); } catch (e) { /* ignore */ }
        return d;
    }

    const state    = () => get('/state/nfl', 10 * MIN);
    const league   = id => get('/league/' + id, 10 * MIN);
    const users    = id => get('/league/' + id + '/users', 10 * MIN);
    const rosters  = id => get('/league/' + id + '/rosters', 5 * MIN);
    // settled = the week is over, so it can be kept longer.
    const matchups = (id, wk, settled) => get('/league/' + id + '/matchups/' + wk, settled ? 60 * MIN : 2 * MIN);
    const transactions = (id, wk, settled) => get('/league/' + id + '/transactions/' + wk, settled ? 60 * MIN : 5 * MIN);
    const tradedPicks = id => get('/league/' + id + '/traded_picks', 10 * MIN);

    function logoUrl(teamLogo, profileId) {
        // Team logo first (a full address), then the owner's Sleeper picture.
        if (typeof teamLogo === 'string' && /^https:\/\//.test(teamLogo)) return teamLogo;
        if (typeof profileId === 'string' && /^[a-z0-9]+$/i.test(profileId))
            return 'https://sleepercdn.com/avatars/thumbs/' + profileId;
        return '';
    }

    // One level, put together: league settings plus a list of teams in standings order.
    // The owner is taken from this season's roster, never from a roster slot's history.
    async function level(l) {
        const [lg, us, ro] = await Promise.all([league(l.id), users(l.id), rosters(l.id)]);
        const uById = {};
        (us || []).forEach(u => { uById[u.user_id] = u; });
        const teams = (ro || []).map(r => {
            const u = uById[r.owner_id] || {};
            const md = u.metadata || {};
            const s = r.settings || {};
            return {
                rosterId: r.roster_id,
                name: (md.team_name || (ITC.teamNames || {})[u.user_id] || (ITC.teamNames || {})[String(u.display_name || '').toLowerCase()] || u.display_name || 'Team ' + r.roster_id).trim(),
                owner: u.display_name || '',
                logo: logoUrl(md.avatar, u.avatar),
                wins: s.wins || 0, losses: s.losses || 0, ties: s.ties || 0,
                pf: (s.fpts || 0) + (s.fpts_decimal || 0) / 100,
                pa: (s.fpts_against || 0) + (s.fpts_against_decimal || 0) / 100,
                division: s.division || null,
                players: r.players || [], starters: r.starters || [],
                taxi: r.taxi || [], reserve: r.reserve || []
            };
        });
        teams.sort((a, b) => b.wins - a.wins || b.pf - a.pf);
        teams.forEach((t, i) => { t.rank = i + 1; });
        const byRoster = {};
        teams.forEach(t => { byRoster[t.rosterId] = t; });
        const divNames = {};
        const meta = lg.metadata || {};
        Object.keys(meta).forEach(k => {
            const m = /^division_(\d+)$/.exec(k);
            if (m) divNames[m[1]] = meta[k];
        });
        return { key: l.key, name: l.name, id: l.id, league: lg, teams, byRoster, divNames };
    }

    // Player names. Sleeper's list is large, so it is trimmed and kept in the
    // browser for a week. Loaded only when a roster is opened.
    let playersPromise = null;
    function idb(mode, fn) {
        return new Promise((resolve, reject) => {
            const open = indexedDB.open('itc', 1);
            open.onupgradeneeded = () => open.result.createObjectStore('kv');
            open.onerror = () => reject(open.error);
            open.onsuccess = () => {
                const tx = open.result.transaction('kv', mode);
                const req = fn(tx.objectStore('kv'));
                tx.oncomplete = () => resolve(req && req.result);
                tx.onerror = () => reject(tx.error);
            };
        });
    }
    function players() {
        if (playersPromise) return playersPromise;
        playersPromise = (async () => {
            try {
                const hit = await idb('readonly', s => s.get('players'));
                if (hit && Date.now() - hit.t < 7 * 24 * 60 * MIN) return hit.d;
            } catch (e) { /* no local store: fetch instead */ }
            const res = await fetch(BASE + '/players/nfl');
            if (!res.ok) throw new Error('Sleeper answered ' + res.status);
            const all = await res.json();
            const d = {};
            Object.keys(all).forEach(id => {
                const p = all[id];
                const name = ((p.first_name || '') + ' ' + (p.last_name || '')).trim() || p.full_name || id;
                d[id] = [name, p.position || '', p.team || ''];
            });
            try { await idb('readwrite', s => s.put({ t: Date.now(), d }, 'players')); } catch (e) { /* ignore */ }
            return d;
        })();
        playersPromise.catch(() => { playersPromise = null; });
        return playersPromise;
    }

    return { state, league, users, rosters, matchups, transactions, tradedPicks, level, players };
})();
