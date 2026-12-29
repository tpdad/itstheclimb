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
    // Fallback team names, for an owner who has no team name set in Sleeper (it happens after a relegation).
    // Keyed by Sleeper user id and by username in small letters. Sleeper's own team name always wins when there is one.
    // From the commissioner's earlier list of teams and owners (old site file js/constants.js), spelled as in the Dynasty Rankings.
    teamNames: {
        "368921092460462080": "Southie Thunder Buddies",
        "philosopherdan": "Southie Thunder Buddies",
        "310953370741407744": "Lake Champlain Champs",
        "dylanjstoll": "Lake Champlain Champs",
        "846183516587806720": "Point Pleasant Mothmen",
        "che": "Point Pleasant Mothmen",
        "chemistbee": "Point Pleasant Mothmen",
        "399425495596290048": "New England Blinkahs",
        "tutes1173": "New England Blinkahs",
        "996516356587753472": "Mar a Lago Bed Bugs",
        "happpy": "Mar a Lago Bed Bugs",
        "867150076190052352": "Bikini Bottom Angry Birds",
        "samjacobs10": "Bikini Bottom Angry Birds",
        "337735453614567424": "Driftwood Broncos",
        "sloppyjoes": "Driftwood Broncos",
        "996510865815953408": "Wukanda dolphins",
        "minic": "Wukanda dolphins",
        "607155371257163776": "Mooloolaba Love Tanks",
        "steaminwilliebeamens": "Mooloolaba Love Tanks",
        "818613649684946944": "Rhody Quahogs",
        "squirtlesquad187": "Rhody Quahogs",
        "547635526044360704": "CT Cool Catz",
        "plak13": "CT Cool Catz",
        "893945727754317824": "Lone Star Legends",
        "cbabybell": "Lone Star Legends",
        "859484510746681344": "Manitoba MooseKnuckles",
        "cellyl77": "Manitoba MooseKnuckles",
        "867232149391265792": "Washington WarHawks",
        "lokisam": "Washington WarHawks",
        "1078334787837829120": "New York Red Hulks",
        "dynastyghoul": "New York Red Hulks",
        "721895832546390016": "Puddletown Panthers",
        "christiandior23": "Puddletown Panthers",
        "815024153592745984": "London Silly Nannies",
        "ryguy5188": "London Silly Nannies",
        "868646780299010048": "The Bog Cloggers",
        "aidanwhite234": "The Bog Cloggers"
    },
    // FantasyPros Dynasty Trade Value Chart. UPDATE ON THE 1ST OF EACH MONTH: the four addresses come from the new month's article
    // (each position's chart has a "Get the data" address ending in dataset.csv), and the pick values from its two pick tables.
    // Picks use the superflex value for the middle of the round, because the slot is not known until the draft order is set:
    // 2027 1st = mean of picks 1.06 and 1.07; 2nd and 3rd = the "Mid" lines. 2028 1st = the 1.04-1.06 line; 2nd and 3rd = mean of Early and Late.
    // 2029 is not on the chart, so 2028's figures are used. The same lines are in duet/weekfacts.js: change both together.
    tradeChart: {
        label: 'FantasyPros Dynasty Trade Value Chart, December 2026',
        QB: ['https://datawrapper.dwcdn.net/lg4N3/1/dataset.csv', 'SF Value'],
        RB: ['https://datawrapper.dwcdn.net/noNIP/1/dataset.csv', 'Trade Value'],
        WR: ['https://datawrapper.dwcdn.net/8aLhc/1/dataset.csv', 'Trade Value'],
        TE: ['https://datawrapper.dwcdn.net/dEwpT/1/dataset.csv', 'TEP Value'],
        picks: { 2027: { 1: 57, 2: 39, 3: 28 }, 2028: { 1: 43, 2: 23, 3: 10 }, 2029: { 1: 43, 2: 23, 3: 10 } }
    },
    // THE OFFSEASON (Top Level). Teams are Sleeper roster numbers. Who went down and who finished where is the commissioner's call:
    // change these only on his word. Every point value and rule number comes from data/droplist.js, not from here.
    offseason: {
        season: 2027,
        relegated: [9, 11, 7, 10],      // dolphins, Bed Bugs, Red Hulks, Broncos
        maybe: { 7: 'The Red Hulks can still save themselves in week 17. If they do, this is worked out again without them.' },
        // Finish of each team that stays: 0 Championship opponent, 1 second round loser, 2 first round loser, 3 non-playoff.
        finish: { 3: 0, 1: 0, 12: 1, 5: 1, 6: 2, 8: 2, 4: 3, 2: 3 },
        toDispersal: [3, 1],            // teams whose drops go into the dispersal draft because the pool is under the floor
        // Where drops and draft picks are kept. 'messages': in the folder the Office's messages use, which is already open (2026-12-29,
        // because Google would not let the commissioner into Firebase). 'locked': the add-only folder, once its rules are published.
        store: 'messages',
        measured: null                  // the official floor measurement, once the commissioner says relegation is settled
    },
    // The league database: weekly write-ups and the commissioner's messages.
    feed: { project: 'itc-league', collection: 'feed', updates: 'updates' }
};
