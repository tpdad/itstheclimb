// It's the Climb: site settings. Change things here, not in the other files.
// Nothing in this file is a league rule or record. Those live in League Documents.
const ITC = {
    name: "It's the Climb",
    // Sleeper league for each level, this season. Update at the start of each season.
    levels: [
        { key: 'top',    id: '1312154762648506368', name: 'Top Level' },
        { key: 'mid',    id: '1312155068753006592', name: 'Mid League' },
        { key: 'cellar', id: '1312155365764263936', name: 'The Cellar' }
    ],
    lastWeek: 17,                   // last fantasy week (playoffs end week 17)
    pickSeasons: [2027, 2028, 2029],// seasons whose picks can be traded
    pickRounds: [1, 2, 3],          // rounds that can be traded
    // The league database: weekly write-ups and the commissioner's messages.
    feed: { project: 'itc-league', collection: 'feed', updates: 'updates' }
};
