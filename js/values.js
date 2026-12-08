// It's the Climb: player trade values, read from the FantasyPros Dynasty Trade Value Chart each time a page needs them.
// The chart's addresses and the pick values are in config.js (ITC.tradeChart) and change on the 1st of each month.
// Quarterbacks use the superflex column, tight ends the TE premium column. A player not on the chart is worth 0.
const Values = (() => {
    'use strict';
    let going = null;
    const ALIAS = { bamknight: 'zonovanknight' };
    const norm = s => { const n = String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[.'’]/g, '')
        .replace(/\b(jr|sr|ii|iii|iv|v)\b/g, '').replace(/[^a-z]/g, ''); return ALIAS[n] || n; };
    function load() {
        if (going) return going;
        going = (async () => {
            const C = ITC.tradeChart, players = await Sleeper.players();
            const by = {}, any = {};
            Object.keys(players).forEach(id => {
                const x = players[id], n = norm(x[0]);
                (any[n] = any[n] || []).push({ id, team: x[2], pos: x[1] });
                if (['QB', 'RB', 'WR', 'TE'].indexOf(x[1]) >= 0) (by[n + '|' + x[1]] = by[n + '|' + x[1]] || []).push({ id, team: x[2] });
            });
            const val = {}, rows = [], missed = [];
            let ok = true;
            await Promise.all(['QB', 'RB', 'WR', 'TE'].map(async pos => {
                try {
                    const res = await fetch(C[pos][0]);
                    if (!res.ok) throw new Error('chart');
                    const lines = (await res.text()).trim().split(/\r?\n/).map(l => l.split('\t'));
                    const head = lines[0], ci = head.indexOf(C[pos][1]), ni = head.indexOf('Name'), ti = head.indexOf('Team');
                    if (ci < 0 || ni < 0) throw new Error('columns');
                    lines.slice(1).forEach(c => {
                        const v = parseFloat(c[ci]);
                        if (!c[ni] || isNaN(v) || /^All Other/i.test(c[ni])) return;
                        const team = (c[ti] || '').replace('JAC', 'JAX');
                        let cand = by[norm(c[ni]) + '|' + pos] || [];
                        if (!cand.length) cand = (any[norm(c[ni])] || []).filter(x => x.team === team);   // listed at another position in Sleeper
                        const hit = cand.length === 1 ? cand[0] : (cand.filter(x => x.team === team)[0] || cand[0]);
                        if (hit) { val[hit.id] = v; rows.push({ id: hit.id, name: c[ni], pos, nfl: c[ti] || '', value: v }); }
                        else missed.push(c[ni]);
                    });
                } catch (e) { ok = false; }
            }));
            return { val, rows, ok, missed, label: C.label, of: id => val[id] || 0 };
        })();
        going.catch(() => { going = null; });
        return going;
    }
    const pick = (season, round) => ((ITC.tradeChart.picks[season] || {})[round]) || 0;
    return { load, pick };
})();
