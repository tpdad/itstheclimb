// It's the Climb: the Office's controls for the dispersal draft, on desk.html.
(() => {
    'use strict';
    const el = document.getElementById('draftdesk');
    if (!el) return;
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const D = DraftMath, L = Draft.real();
    let x, others = [], armed = '';
    const run = () => D.run(L.rows(), Ledger.isOffice);
    async function open() {
        el.innerHTML = '<p>Loading…</p>';
        try {
            const lv = await Promise.all(ITC.levels.filter(l => l.key !== 'top').map(Sleeper.level));
            x = await Drops.load(true);
            others = [].concat(...lv.map(l => l.teams.map(t => ({ name: t.name, user: t.owner, level: l.name })))).concat(x.lv.teams.map(t => ({ name: t.name, user: t.owner, level: 'Top Level' })));
            await L.refresh();
        } catch (e) { el.innerHTML = '<p class="bad">' + esc(e.message) + '</p><p><button id="dk-again" type="button">Try again</button></p>'; document.getElementById('dk-again').onclick = open; if (!x) return; el.insertAdjacentHTML('afterbegin', ''); return; }
        draw();
    }
    function draw(msg) {
        const s = run(), p = Drops.poolOf(x), started = !!s.setup;
        const pick = i => '<label class="f">Pick ' + (i + 1) + '<br><select class="dk-seat"><option value="">' + (i < 2 ? 'Choose a team' : 'Nobody') + '</option>' + others.map((t, n) => '<option value="' + n + '">' + esc(t.name + ' (' + t.user + ', ' + t.level + ')') + '</option>').join('') + '</select></label>';
        let h = '';
        if (started) h += '<p><b>' + (s.done ? 'The draft is over.' : 'The draft is running.') + '</b> ' + s.picks.length + ' of ' + s.total + ' picks made' + (s.clock >= 0 ? '. On the clock: <b>' + esc(s.seats[s.clock].name) + '</b>' : '') + '.</p>' +
            '<label class="f">Player<br><input type="text" id="dk-find" list="dk-free" placeholder="Start typing a name"><datalist id="dk-free">' + s.order.filter(k => D.free(s, k)).map(k => '<option value="' + esc(s.items[k].n + ' (' + s.items[k].p + ')') + '">').join('') + '</datalist></label>' +
            '<div><button type="button" id="dk-for"' + (s.clock < 0 ? ' disabled' : '') + '>Pick him for the team on the clock</button><button type="button" class="plain" id="dk-out">Take him out of the pool</button><button type="button" class="plain" id="dk-undo"' + (s.picks.length ? '' : ' disabled') + '>Undo the last pick</button></div>' +
            '<p class="small muted">Undo also clears that team’s list, so it does not pick the same player again at once.</p>';
        h += '<details' + (started ? '' : ' open') + '><summary>' + (started ? 'Start over' : 'Start the draft') + '</summary><p>Pool now: ' + p.items.length + ' players and ' + p.extra.length + ' pick' + (p.extra.length === 1 ? '' : 's') + '. Measured ' + p.measured + ' against ' + p.need + ', plus ' + p.added + ' from drops named so far.</p>' +
            (ITC.offseason.toDispersal.filter(r => !x.saved[r]).length ? '<p class="bad">Still to name their drops: ' + ITC.offseason.toDispersal.filter(r => !x.saved[r]).map(r => esc(x.name(r))).join(', ') + '.</p>' : '') +
            [0, 1, 2, 3, 4].map(pick).join('') + '<label class="f">Rounds<br><input type="number" id="dk-rounds" min="1" max="40" value="18"></label><label class="f">Hours for each pick, shown on the page (0 for none)<br><input type="number" id="dk-hours" min="0" max="72" value="8"></label>' +
            '<div><button type="button" id="dk-start">' + (armed === 'start' ? (started ? 'Yes, erase the draft and start over' : 'Yes, start the draft') : (started ? 'Start over' : 'Start the draft')) + '</button></div></details><p id="dk-say" role="status">' + esc(msg || '') + '</p>';
        const keep = armed && el.querySelector('.dk-seat') ? { seats: Array.from(el.querySelectorAll('.dk-seat'), q => q.value), r: el.querySelector('#dk-rounds').value, h: el.querySelector('#dk-hours').value } : null;
        el.innerHTML = h;
        if (keep) { el.querySelectorAll('.dk-seat').forEach((q, i) => { q.value = keep.seats[i]; }); el.querySelector('#dk-rounds').value = keep.r; el.querySelector('#dk-hours').value = keep.h; el.querySelector('details').open = true; }
        const say = t => { el.querySelector('#dk-say').textContent = t; };
        const send = async (post, good) => { say('Saving…'); try { await L.add(Ledger.office(post)); armed = ''; draw(good); } catch (e) { say('Not saved. ' + e.message); } };
        const chosen = () => { const t = el.querySelector('#dk-find').value; return s.order.find(k => D.free(s, k) && s.items[k].n + ' (' + s.items[k].p + ')' === t); };
        if (started) {
            el.querySelector('#dk-for').onclick = () => { const k = chosen(); return k ? send({ type: 'pickfor', k }, 'Picked.') : say('Choose a player from the list first.'); };
            el.querySelector('#dk-out').onclick = () => { const k = chosen(); return k ? send({ type: 'remove', k }, 'Taken out.') : say('Choose a player from the list first.'); };
            el.querySelector('#dk-undo').onclick = () => send({ type: 'undo' }, 'Undone.');
        }
        el.querySelector('#dk-start').onclick = () => {
            const n = Array.from(el.querySelectorAll('.dk-seat'), q => q.value).filter(v => v !== ''), rounds = +el.querySelector('#dk-rounds').value, hours = +el.querySelector('#dk-hours').value;
            if (n.length < 2) return say('Choose at least two teams.');
            if (new Set(n).size !== n.length) return say('A team is in there twice.');
            if (!(rounds >= 1 && rounds <= 40)) return say('Rounds should be 1 to 40.');
            if (armed !== 'start') { armed = 'start'; draw('Press once more to go ahead.'); return; }
            send({ type: 'setup', seats: n.map(i => ({ name: others[i].name, user: others[i].user })), rounds, hours, items: Draft.items(x, p) }, 'The draft is open.');
        };
    }
    document.getElementById('dk-open').onclick = open;
})();
