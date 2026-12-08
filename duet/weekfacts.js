// It's the Climb: the week's numbers, worked out by code for the weekly write-up.
// Runs in Node 18 or later:   node weekfacts.js            (the week that just finished)
//                             node weekfacts.js 13         (a named week)
// It prints one JSON object. Nothing here is an opinion and nothing is estimated: every figure is read from
// Sleeper, the NFL schedule Sleeper serves, or the FantasyPros dynasty trade value chart, or is added up from those.
// The writer adds sentences around these facts and must not introduce a number that is not in this output.
'use strict';
const ITC_FACTS = (() => {
    const S = 'https://api.sleeper.app/v1';
    const LEVELS = [
        { key: 'top', id: '1312154762648506368', name: 'Top Level' },
        { key: 'mid', id: '1312155068753006592', name: 'Mid League' },
        { key: 'cellar', id: '1312155365764263936', name: 'The Cellar' }
    ];
    // Team names for owners with none set in Sleeper (commissioner's records).
    const NAMES = { '867232149391265792': 'Washington WarHawks', '868646780299010048': 'The Bog Cloggers' };
    // FantasyPros Dynasty Trade Value Chart. Update these lines when the new chart comes out on the 1st of each month.
    // QBs use the superflex column and tight ends the TE premium column (commissioner, 2026-12-08). A player not on the chart is worth 0.
    const CHART = {
        label: 'FantasyPros Dynasty Trade Value Chart, December 2026',
        QB: ['https://datawrapper.dwcdn.net/lg4N3/1/dataset.csv', 'SF Value'],
        RB: ['https://datawrapper.dwcdn.net/noNIP/1/dataset.csv', 'Trade Value'],
        WR: ['https://datawrapper.dwcdn.net/8aLhc/1/dataset.csv', 'Trade Value'],
        TE: ['https://datawrapper.dwcdn.net/dEwpT/1/dataset.csv', 'TEP Value'],
        // Draft picks in a trade use the chart's superflex value for the middle of the round (commissioner, 2026-12-08), since the slot
        // is not known until the draft order is set. 2027: 1st is the mean of picks 1.06 and 1.07, 2nd and 3rd are the chart's "Mid" lines.
        // 2028: 1st is the chart's 1.04-1.06 line, 2nd and 3rd are the mean of its Early and Late lines. 2029 is not on the chart; 2028's figures are used.
        picks: { 2027: { 1: 57, 2: 39, 3: 28 }, 2028: { 1: 43, 2: 23, 3: 10 }, 2029: { 1: 43, 2: 23, 3: 10 } }
    };
    const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[.'’]/g, '')
        .replace(/\b(jr|sr|ii|iii|iv|v)\b/g, '').replace(/[^a-z]/g, '');
    const r2 = n => Math.round(n * 100) / 100;
    const rec = t => t.wins + '-' + t.losses + (t.ties ? '-' + t.ties : '');

    async function run(get, weekArg) {
        const json = async u => JSON.parse(await get(u));
        const state = await json(S + '/state/nfl');
        const season = +state.season;
        // The week that has finished: Sleeper's clock moves to the next week once Monday's game is over.
        let week = weekArg ? +weekArg : (state.season_type === 'regular' ? Math.max(1, state.week - 1) : 17);
        const out = { league: "It's the Climb", season, week, nextWeek: week + 1, made: new Date().toISOString(), sources: ['Sleeper', CHART.label], levels: {}, notes: [] };

        // ---- trade values ----
        const players = await json(S + '/players/nfl');
        const byName = {};
        Object.keys(players).forEach(id => {
            const p = players[id];
            if (!p || ['QB', 'RB', 'WR', 'TE'].indexOf(p.position) < 0) return;
            const k = norm((p.first_name || '') + (p.last_name || '')) + '|' + p.position;
            (byName[k] = byName[k] || []).push({ id, team: p.team || '', rank: p.search_rank || 99999 });
        });
        const value = {};          // Sleeper player id -> chart value
        const chartRows = [];
        let chartOk = true;
        for (const pos of ['QB', 'RB', 'WR', 'TE']) {
            try {
                const lines = (await get(CHART[pos][0])).trim().split(/\r?\n/).map(l => l.split('\t'));
                const head = lines[0], ci = head.indexOf(CHART[pos][1]), ni = head.indexOf('Name'), ti = head.indexOf('Team');
                if (ci < 0 || ni < 0) throw new Error('columns changed');
                lines.slice(1).forEach(c => {
                    const v = parseFloat(c[ci]);
                    if (!c[ni] || isNaN(v) || /^All Other/i.test(c[ni])) return;
                    const cand = byName[norm(c[ni]) + '|' + pos] || [];
                    const team = (c[ti] || '').replace('JAC', 'JAX');
                    const hit = cand.length === 1 ? cand[0] : (cand.filter(x => x.team === team)[0] || cand.sort((a, b) => a.rank - b.rank)[0]);
                    if (hit) { value[hit.id] = v; chartRows.push({ id: hit.id, name: c[ni], pos, nfl: c[ti] || '', value: v }); }
                    else out.notes.push('Trade chart player not matched to Sleeper: ' + c[ni] + ' (' + pos + ')');
                });
            } catch (e) { chartOk = false; out.notes.push('Trade values for ' + pos + ' could not be read: ' + e.message); }
        }
        out.tradeValuesRead = chartOk;
        const P = id => { const p = players[id] || {}; return { name: ((p.first_name || '') + ' ' + (p.last_name || '')).trim() || ('Player ' + id), pos: p.position || '', nfl: p.team || '' }; };
        const pickValue = (yr, rd) => ((CHART.picks[yr] || {})[rd]) || 0;
        const ordinal = n => ({ 1: '1st', 2: '2nd', 3: '3rd' }[n] || n + 'th');

        // ---- NFL byes next week ----
        try {
            const sched = await json('https://api.sleeper.app/schedule/nfl/regular/' + season);
            const all = new Set(), playing = new Set();
            sched.forEach(g => { all.add(g.home); all.add(g.away); if (+g.week === week + 1) { playing.add(g.home); playing.add(g.away); } });
            out.nflByesNextWeek = playing.size ? Array.from(all).filter(t => !playing.has(t)).sort() : [];
        } catch (e) { out.notes.push('NFL schedule could not be read, so byes are not listed.'); }

        // ---- each level ----
        for (const L of LEVELS) {
            const [lg, users, rosters] = await Promise.all([json(S + '/league/' + L.id), json(S + '/league/' + L.id + '/users'), json(S + '/league/' + L.id + '/rosters')]);
            const playoffStart = (lg.settings && lg.settings.playoff_week_start) || 15, playoffTeams = (lg.settings && lg.settings.playoff_teams) || 6;
            const lastReg = playoffStart - 1;
            const teams = rosters.map(r => {
                const u = users.find(x => x.user_id === r.owner_id) || {}, md = u.metadata || {}, s = r.settings || {};
                return { rid: r.roster_id, team: (md.team_name || NAMES[u.user_id] || u.display_name || 'Team ' + r.roster_id).trim(), owner: u.display_name || '',
                    wins: s.wins || 0, losses: s.losses || 0, ties: s.ties || 0, pf: (s.fpts || 0) + (s.fpts_decimal || 0) / 100, division: s.division || 0,
                    players: (r.players || []).map(String) };
            });
            const T = {}; teams.forEach(t => { T[t.rid] = t; });
            const byRecord = (a, b) => b.wins - a.wins || b.pf - a.pf;
            // Seeding the way Sleeper does it: division winners first, then record, then points.
            const divs = Array.from(new Set(teams.map(t => t.division))).filter(Boolean);
            const winners = divs.map(d => teams.filter(t => t.division === d).sort(byRecord)[0]).sort(byRecord);
            const rest = teams.filter(t => winners.indexOf(t) < 0).sort(byRecord);
            let seeded = winners.concat(rest);
            const playoffN = (lg.settings && lg.settings.playoff_teams) || 6;
            // Article X, the fail-safe: if the league's highest-scoring team is outside the playoff places, it takes the last one.
            const best = teams.slice().sort((a, b) => b.pf - a.pf)[0];
            let bumped = null;
            if (seeded.indexOf(best) >= playoffN) {
                bumped = seeded[playoffN - 1];
                seeded = seeded.filter(t => t !== best);
                seeded.splice(playoffN - 1, 0, best);
            }
            seeded.forEach((t, i) => { t.seed = i + 1; });

            // weeks played so far
            const weeks = [];
            for (let w = 1; w <= Math.min(week, 17); w++) weeks.push(await json(S + '/league/' + L.id + '/matchups/' + w));
            const games = rows => {
                const by = {};
                rows.forEach(m => { if (m.matchup_id != null) (by[m.matchup_id] = by[m.matchup_id] || []).push(m); });
                return Object.keys(by).map(k => by[k]).filter(g => g.length === 2);
            };
            const thisWeek = weeks[week - 1] || [];
            const results = games(thisWeek).map(g => {
                const a = g[0].points >= g[1].points ? g[0] : g[1], b = a === g[0] ? g[1] : g[0];
                return { winner: T[a.roster_id].team, winnerScore: r2(a.points), loser: T[b.roster_id].team, loserScore: r2(b.points), margin: r2(a.points - b.points) };
            }).sort((x, y) => x.margin - y.margin);
            const scores = thisWeek.filter(m => m.matchup_id != null).map(m => ({ team: T[m.roster_id].team, score: r2(m.points) })).sort((a, b) => b.score - a.score);

            // Power Ranking (results only), as agreed in the build spec: 25% record, 25% all-play, 50% scoring
            // (70% season average, 30% last three weeks). 100 is an average team. Regular-season weeks only.
            const regWeeks = weeks.slice(0, Math.min(week, lastReg));
            const pts = {}, ap = {};
            teams.forEach(t => { pts[t.rid] = []; ap[t.rid] = { w: 0, g: 0 }; });
            regWeeks.forEach(rows => {
                const played = rows.filter(m => m.matchup_id != null);
                played.forEach(m => {
                    pts[m.roster_id].push(m.points || 0);
                    played.forEach(o => { if (o !== m) { ap[m.roster_id].g++; ap[m.roster_id].w += m.points > o.points ? 1 : m.points === o.points ? 0.5 : 0; } });
                });
            });
            const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
            const blend = {}; teams.forEach(t => { blend[t.rid] = 0.7 * mean(pts[t.rid]) + 0.3 * mean(pts[t.rid].slice(-3)); });
            const leagueBlend = mean(teams.map(t => blend[t.rid])) || 1;
            const power = teams.map(t => {
                const g = t.wins + t.losses + t.ties, recIdx = g ? ((t.wins + 0.5 * t.ties) / g) / 0.5 * 100 : 100;
                const apIdx = ap[t.rid].g ? (ap[t.rid].w / ap[t.rid].g) / 0.5 * 100 : 100, scIdx = blend[t.rid] / leagueBlend * 100;
                return { team: t.team, power: r2(0.25 * recIdx + 0.25 * apIdx + 0.5 * scIdx), record: rec(t), allPlay: ap[t.rid].w + '-' + (ap[t.rid].g - ap[t.rid].w),
                    seasonAverage: r2(mean(pts[t.rid])), lastThreeAverage: r2(mean(pts[t.rid].slice(-3))) };
            }).sort((a, b) => b.power - a.power);
            power.forEach((p, i) => { p.rank = i + 1; });

            // Where things stand. "If the regular season ended today."
            const topScorer = teams.slice().sort((a, b) => b.pf - a.pf)[0], lowScorer = teams.slice().sort((a, b) => a.pf - b.pf)[0];
            const picture = { topScorerRuleUsed: bumped ? best.team + ' is the highest scorer and takes the last playoff place from ' + bumped.team : null, regularSeasonEndsAfterWeek: lastReg, weeksLeft: Math.max(0, lastReg - week), playoffSeeds: seeded.slice(0, playoffTeams).map(t => ({ seed: t.seed, team: t.team, record: rec(t), pointsFor: r2(t.pf), bye: t.seed <= winners.length })) };
            const out6 = seeded.slice(playoffTeams);
            if (L.key === 'top') {
                // Relegation tournament seeding (commissioner, 2026-12-08): seed 7 is the best record outside the playoffs, points the tiebreak;
                // seed 8 is the highest season points among the other five; the last four are seeded by record and play head to head in week 15.
                const s7 = out6[0], s8 = out6.slice(1).sort((a, b) => b.pf - a.pf)[0], last4 = out6.filter(t => t !== s7 && t !== s8).sort(byRecord);
                const row = (t, n) => ({ seed: n, team: t.team, record: rec(t), pointsFor: r2(t.pf) });
                picture.relegationTournament = { seed7: s7 && row(s7, 7), seed8: s8 && row(s8, 8), bottomFour: last4.map((t, i) => row(t, 9 + i)),
                    week15Games: last4.length === 4 ? [[last4[0].team, last4[3].team], [last4[1].team, last4[2].team]] : [],
                    rule: 'Week 15: 9 plays 12 and 10 plays 11, and the two losers are relegated. Seeds 7 and 8 do not play a game: each is safe if it outscores both week 15 winners, and at risk if either winner outscores it.' };
            } else if (L.key === 'mid') {
                let four = seeded.slice(-4);
                const lowInPlayoffs = lowScorer.seed <= playoffTeams;
                if (four.indexOf(lowScorer) < 0 && !lowInPlayoffs) four = [lowScorer].concat(four.slice(1)).sort((a, b) => a.seed - b.seed);
                picture.promotionToTopLevel = { topRegularSeasonScorer: { team: topScorer.team, pointsFor: r2(topScorer.pf) }, alsoPromoted: 'the playoff champion, then the next best finishers until every place left by relegated Top Level teams is filled' };
                picture.relegationTournament = { teams: four.map(t => ({ seed: t.seed, team: t.team, record: rec(t), pointsFor: r2(t.pf) })), lowestScorer: { team: lowScorer.team, pointsFor: r2(lowScorer.pf) },
                    rule: 'The bottom four by standings play off and the losers drop to The Cellar. Two teams go down.' };
            } else {
                picture.promotionToMidLeague = { topRegularSeasonScorer: { team: topScorer.team, pointsFor: r2(topScorer.pf) }, alsoPromoted: 'the playoff champion' };
            }

            // next week's games
            let next = [];
            try {
                next = games(await json(S + '/league/' + L.id + '/matchups/' + (week + 1))).map(g => {
                    const a = T[g[0].roster_id], b = T[g[1].roster_id];
                    return { a: a.team, aRecord: rec(a), aSeed: a.seed, b: b.team, bRecord: rec(b), bSeed: b.seed, seedGap: Math.abs(a.seed - b.seed),
                        bothInPlayoffSpots: a.seed <= playoffTeams && b.seed <= playoffTeams, acrossTheLine: (a.seed <= playoffTeams) !== (b.seed <= playoffTeams) };
                });
            } catch (e) { /* no schedule yet */ }

            // trades this week
            const trades = [];
            try {
                (await json(S + '/league/' + L.id + '/transactions/' + week)).filter(x => x.type === 'trade' && x.status === 'complete').forEach(x => {
                    const sides = (x.roster_ids || []).map(rid => {
                        const got = [];
                        Object.keys(x.adds || {}).forEach(pid => { if (x.adds[pid] === rid) { const p = P(pid); got.push({ what: p.name + (p.pos ? ' (' + p.pos + ')' : ''), value: value[pid] || 0 }); } });
                        (x.draft_picks || []).forEach(dp => { if (dp.owner_id === rid) got.push({ what: dp.season + ' ' + ordinal(dp.round) + '-round pick' + (T[dp.roster_id] && dp.roster_id !== rid ? ' (' + T[dp.roster_id].team + '’s)' : ''), value: pickValue(+dp.season, dp.round), midRoundValue: true }); });
                        (x.waiver_budget || []).forEach(wb => { if (wb.receiver === rid) got.push({ what: '$' + wb.amount + ' of waiver budget', value: 0, notValued: true }); });
                        return { team: T[rid] ? T[rid].team : 'Team ' + rid, received: got, totalValueNow: r2(got.reduce((s, g) => s + g.value, 0)) };
                    });
                    trades.push({ date: new Date(x.status_updated || x.created).toISOString().slice(0, 10), sides });
                });
            } catch (e) { out.notes.push(L.name + ': trades could not be read.'); }

            // best players nobody has, by trade value
            const taken = new Set([].concat.apply([], teams.map(t => t.players)));
            const freeAgents = chartRows.filter(c => !taken.has(c.id)).sort((a, b) => b.value - a.value).slice(0, 6).map(c => ({ player: c.name, pos: c.pos, nfl: c.nfl, value: c.value }));

            out.levels[L.key] = { name: L.name, teams: teams.length,
                standings: seeded.map(t => ({ seed: t.seed, team: t.team, record: rec(t), pointsFor: r2(t.pf) })),
                weekResults: results, weekScores: scores, weekAverage: r2(mean(scores.map(s => s.score))),
                picture, powerRanking: power, nextWeekGames: next, tradesThisWeek: trades, bestAvailable: freeAgents };
        }
        return out;
    }
    return { run, LEVELS, CHART };
})();

if (typeof module !== 'undefined' && typeof window === 'undefined') {
    // Node: fetch from the internet, or read files from a folder given as  --dir <folder>  (one file per address, see the instructions).
    const args = process.argv.slice(2), di = args.indexOf('--dir'), dir = di >= 0 ? args[di + 1] : null, wk = args.filter((a, i) => /^\d+$/.test(a) && i !== di + 1)[0];
    const name = u => u.replace(/^https?:\/\//, '').replace(/[^A-Za-z0-9.]+/g, '_');
    const get = async u => {
        if (dir) return require('fs').readFileSync(require('path').join(dir, name(u)), 'utf8');
        const r = await fetch(u);
        if (!r.ok) throw new Error(u + ' answered ' + r.status);
        return r.text();
    };
    ITC_FACTS.run(get, wk).then(o => console.log(JSON.stringify(o, null, 1))).catch(e => { console.error('FAILED: ' + e.message); process.exit(1); });
}
