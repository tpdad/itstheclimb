// It's the Climb: reads the weekly write-ups from the league database (Firestore).
// Read-only, no keys. Everything read here is treated as plain text, never as page code.
//
// One write-up is one document whose "post" field holds JSON like this:
//   { "v": 1, "season": 2026, "week": 13, "title": "Week 13",
//     "sections": [
//       { "kind": "text",  "heading": "...", "ai": true, "body": "Paragraph.\n\nParagraph." },
//       { "kind": "table", "heading": "...", "columns": ["Team", "Score"], "rows": [["A", "101.2"]], "note": "..." },
//       { "kind": "list",  "heading": "...", "items": ["...", "..."] } ] }
//
// Since 2026-12-08 the database only accepts a write-up or a message whose JSON has  "office": "Office of the Commissioner"  as its
// first key and  "signed": "The League Clerk"  as its last, written with no spacing. This file ignores both.
//
// A message from the commissioner is the same thing in the "updates" folder, with
//   "update": true  in place of season and week:  { "v": 1, "update": true, "title": "...", "sections": [...] }
const Feed = (() => {
    'use strict';
    const str = (v, max) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').slice(0, max);
    const int = v => (typeof v === 'number' && Math.floor(v) === v ? v : null);
    const cache = {};

    function section(s) {
        if (!s || typeof s !== 'object') return null;
        const out = { kind: s.kind, heading: str(s.heading, 120), ai: s.ai === true, note: str(s.note, 400) };
        if (s.kind === 'text') {
            out.body = str(s.body, 8000);
            return out.body ? out : null;
        }
        if (s.kind === 'list') {
            out.items = (Array.isArray(s.items) ? s.items : []).slice(0, 60).map(i => str(i, 600)).filter(Boolean);
            return out.items.length ? out : null;
        }
        if (s.kind === 'table') {
            out.columns = (Array.isArray(s.columns) ? s.columns : []).slice(0, 10).map(c => str(c, 40));
            const n = out.columns.length;
            out.rows = (Array.isArray(s.rows) ? s.rows : []).slice(0, 80).filter(Array.isArray)
                .map(r => out.columns.map((c, i) => str(r[i], 200)));
            return n && out.rows.length ? out : null;
        }
        return null;
    }

    function post(doc) {
        const raw = doc && doc.fields && doc.fields.post && doc.fields.post.stringValue;
        if (!raw || raw.length > 200000) return null;
        let p;
        try { p = JSON.parse(raw); } catch (e) { return null; }
        if (!p || typeof p !== 'object') return null;
        const sections0 = (Array.isArray(p.sections) ? p.sections : []).slice(0, 30).map(section).filter(Boolean);
        const posted0 = Date.parse(doc.updateTime || doc.createTime || '') || 0;
        if (p.update === true) {
            const title = str(p.title, 120);
            if (!title || !sections0.length) return null;
            return { type: 'update', id: String(doc.name || '').split('/').pop(), posted: posted0, title, sections: sections0 };
        }
        const season = int(p.season), week = int(p.week);
        if (season === null || season < 2023 || season > 2100) return null;
        if (week === null || week < 0 || week > 18) return null;
        const sections = (Array.isArray(p.sections) ? p.sections : []).slice(0, 30).map(section).filter(Boolean);
        if (!sections.length) return null;
        const posted = Date.parse(doc.updateTime || doc.createTime || '') || 0;
        return {
            type: 'week', id: season + '-' + week, season, week, posted, sections,
            title: str(p.title, 120) || (week ? 'Week ' + week : season + ' offseason'),
            label: week ? season + ' season, week ' + week : season + ' offseason'
        };
    }

    // Newest first. If a week was posted more than once, the latest one is used.
    async function load(name) {
        const hit = cache[name];
        if (hit && Date.now() - hit.t < 5 * 60 * 1000) return hit.d;
        const res = await fetch('https://firestore.googleapis.com/v1/projects/' + ITC.feed.project +
            '/databases/(default)/documents/' + name + '?pageSize=200');
        if (!res.ok) throw new Error('The league database answered ' + res.status);
        const d = ((await res.json()).documents || []).map(post).filter(Boolean);
        cache[name] = { t: Date.now(), d };
        return d;
    }
    async function posts() {
        const all = (await load(ITC.feed.collection)).filter(p => p.type === 'week');
        all.sort((a, b) => b.season - a.season || b.week - a.week || b.posted - a.posted);
        const seen = {};
        return all.filter(p => (seen[p.id] ? false : (seen[p.id] = true)));
    }
    // The commissioner's messages, newest first.
    async function updates() {
        const all = (await load(ITC.feed.updates)).filter(p => p.type === 'update');
        return all.sort((a, b) => b.posted - a.posted).slice(0, 20);
    }

    return { posts, updates };
})();
