// It's the Climb: how the dispersal draft is worked out. Pure arithmetic, no page code.
// The draft is a list of entries in the order the database received them. Every browser reads the same list and
// works out the same draft, so nobody has to be online for a team's list to make its pick.
// Entries: setup, pick, list; and from the Office only: undo, pickfor, add, remove. An entry that is out of turn,
// for a player already gone, or under the wrong username is passed over.
const DraftMath = (() => {
    'use strict';
    // Snake order: 1 2 3 4, 4 3 2 1, and so on. n counts from 0.
    const seatFor = (n, seats) => { const r = Math.floor(n / seats), i = n % seats; return r % 2 ? seats - 1 - i : i; };
    const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

    function blank() { return { setup: null, seats: [], rounds: 0, total: 0, items: {}, order: [], taken: {}, picks: [], lists: {}, clock: -1, since: '', done: false, skipped: 0 }; }
    const free = (s, k) => !!s.items[k] && s.taken[k] === undefined;

    function settle(s, at) {      // who is up now; and if that team has a list, make its pick
        for (;;) {
            const n = s.picks.length;
            s.done = !!s.setup && (n >= s.total || !s.order.some(k => free(s, k)));
            s.clock = !s.setup || s.done ? -1 : seatFor(n, s.seats.length);
            if (s.clock < 0) return;
            const next = (s.lists[s.clock] || []).find(k => free(s, k));
            if (!next) return;
            take(s, s.clock, next, at, 'list');
        }
    }
    function take(s, seat, k, at, how) { s.taken[k] = s.picks.length; s.picks.push({ n: s.picks.length, seat, k, at, how }); s.since = at; }

    function run(rows, isOffice) {
        let s = blank();
        rows.forEach(r => {
            const p = r.post, at = r.at, boss = isOffice(p);
            if (p.type === 'setup') {
                if (!boss || !Array.isArray(p.seats) || p.seats.length < 2 || !Array.isArray(p.items) || !(p.rounds > 0)) { s.skipped++; return; }
                s = blank(); s.setup = { at, hours: +p.hours || 0, note: String(p.note || '') }; s.since = at;
                s.seats = p.seats.map(x => ({ name: String(x.name || ''), user: String(x.user || '') }));
                s.rounds = Math.floor(p.rounds); s.total = s.rounds * s.seats.length;
                p.items.forEach(i => { if (i && i.k && !s.items[i.k]) { s.items[i.k] = i; s.order.push(i.k); } });
                settle(s, at); return;
            }
            if (!s.setup) { s.skipped++; return; }
            const ours = p.seat >= 0 && p.seat < s.seats.length && (!s.seats[p.seat].user || same(s.seats[p.seat].user, p.user));
            if (p.type === 'pick' && ours && p.seat === s.clock && free(s, p.k)) take(s, p.seat, p.k, at, 'pick');
            else if (p.type === 'list' && ours && Array.isArray(p.keys)) s.lists[p.seat] = p.keys.map(String).filter((k, i, a) => s.items[k] && a.indexOf(k) === i);
            else if (p.type === 'pickfor' && boss && s.clock >= 0 && free(s, p.k)) take(s, s.clock, p.k, at, 'office');
            else if (p.type === 'undo' && boss && s.picks.length) { const x = s.picks.pop(); delete s.taken[x.k]; s.lists[x.seat] = []; s.since = at; }   // the list is cleared so it does not pick again at once
            else if (p.type === 'add' && boss && p.item && p.item.k && !s.items[p.item.k]) { s.items[p.item.k] = p.item; s.order.push(p.item.k); }
            else if (p.type === 'remove' && boss && free(s, p.k)) { delete s.items[p.k]; s.order = s.order.filter(k => k !== p.k); }
            else { s.skipped++; return; }
            settle(s, at);
        });
        return s;
    }
    const left = (s, seat) => (s.lists[seat] || []).filter(k => free(s, k));
    return { run, seatFor, free, left, same };
})();
if (typeof module !== 'undefined') module.exports = DraftMath;
