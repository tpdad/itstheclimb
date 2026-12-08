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
    // The league database: weekly write-ups and the commissioner's messages.
    feed: { project: 'itc-league', collection: 'feed', updates: 'updates' }
};
