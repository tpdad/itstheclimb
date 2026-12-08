# It's the Climb: the weekly write-up (the form of the post; written and posted by the League Clerk)

**How it is posted since 2026-12-08.** The League Clerk writes and posts the write-up from the league browser. No key phrase is
involved, so steps 1 and 3 below (and `post.js`) are no longer used. What the database checks instead is the form: the posted
text must be one line of JSON that opens with `{"office":"Office of the Commissioner",` and closes with
`"signed":"The League Clerk"}`. Anything else is refused. So the outline of a post is:

    {"office":"Office of the Commissioner","v":1,"season":2026,"week":14,"title":"...","sections":[ ... ],"signed":"The League Clerk"}

The sections are as described below. The site adds the visible signature itself.

You write one post a week for the league site, https://tpdad.github.io/itstheclimb/ . It appears under "This Week".
The league is a three-level fantasy football league on Sleeper with promotion and relegation: Top Level, Mid League, The Cellar.

## The one rule that matters

Every number in the post comes from the facts file made in step 1. You write the sentences; you do not work out, estimate,
round differently or recall any number, and you add no news (injuries, real-life events, quotes) from anywhere else.
If a fact you want is not in the file, leave it out.

## Steps

1. Get the two programs (they are public, on the league site) and make the facts:

       curl -sO https://tpdad.github.io/itstheclimb/duet/weekfacts.js
       curl -sO https://tpdad.github.io/itstheclimb/duet/post.js
       node weekfacts.js > facts.json

   This reads Sleeper and the FantasyPros trade value chart. With no number after it, it uses the week that just finished.
   If it prints FAILED, stop and tell the commissioner what it said. Do not write a post from memory.
   Read `notes` in facts.json: it lists anything that could not be read. Leave out any part of the post that depends on it.

2. Write `post.json` in the form below.

3. Post it. The key phrase is the one the commissioner gave you for this job. Pass it in the environment, never in a file:

       ITC_DUET_PHRASE="..." node post.js post.json

   It checks the post, sends it, and reads it back. If it says NOT POSTED, fix what it names and run it again.
   Posting the same week again replaces the earlier post, so a correction is just a second run.

4. Tell the commissioner it is up, in one line, with the title you used.

## When

Tuesday morning, after the Monday night game is final. Weeks 1 to 17. The post covers the week that just finished and looks ahead to the next one.

## The form of the post

    { "v": 1, "season": 2026, "week": 13, "title": "Week 13: a short headline",
      "sections": [ ... ] }

`season` and `week` are the ones in facts.json. Sections, in this order. A section marked "ai": true shows a small
"Written by AI from the week's numbers" label on the site; use it on every section that is your own sentences.

1. **What happened** (kind "text", "ai": true, heading "Week 13 in the three levels").
   Three short paragraphs, one per level, Top Level first. The result that mattered most, the top score, the closest game.
   Use `weekResults`, `weekScores`, `weekAverage`.

2. **Trades** (kind "list", "ai": true, heading "Trades this week"). Only if `tradesThisWeek` has any, in any level.
   One line per trade: who got what, then the value each side received, from `totalValueNow`.
   Say once, in the section's "note": values are today's figures from the FantasyPros dynasty trade value chart
   (superflex for quarterbacks, tight end premium for tight ends); a player not on the chart counts as 0; a draft pick uses the chart's value for the middle of its round, because the slot is not known yet; waiver budget has no value.
   Report the numbers. Do not declare a winner of a trade.

3. **Power Ranking** (kind "table", heading "Power Ranking: Top Level"). Columns: Rank, Team, Power, Record, All-play.
   All twelve teams from `levels.top.powerRanking`. Note: "100 is an average team. A quarter record, a quarter all-play
   record, half scoring (season average with extra weight on the last three weeks)."

4. **The climb** (kind "text", "ai": true, heading "The climb"). Where things stand with `picture.weeksLeft` weeks of regular season left.
   Top Level: the six playoff seeds, then the relegation tournament as it would be seeded today (`picture.relegationTournament`):
   seed 7, seed 8, and the two week 15 games. Mid League: playoff seeds, who leads the race for promotion as top scorer, and the four
   teams in the relegation tournament. The Cellar: playoff seeds and the top scorer. Always say "as things stand". If `picture.topScorerRuleUsed` is not empty, say so in one sentence.
   Four Top Level teams go down in a normal year; two Mid League teams go down; the commissioner decides anything involving immunity.
   Do not predict who will be relegated or promoted.

5. **Coming up** (kind "text", "ai": true, heading "Week 14").
   The two or three games that matter most next week, from `nextWeekGames` (look for `acrossTheLine` and small `seedGap`
   near the playoff line, and games between relegation-tournament teams). Then one line with the NFL teams on bye
   (`nflByesNextWeek`), so owners check their lineups. Then, for the Top Level only, the best players nobody has
   (`levels.top.bestAvailable`) as "player, position, value".

In playoff weeks (15 to 17) there is no next-week regular season: write what the facts show and skip what is empty.

## Style

Plain, friendly, a little dry. Short paragraphs. Team names exactly as in the facts. No real names of people: team names and
Sleeper usernames only. No emoji. About 400 to 600 words of prose in all. Plain text only: no markdown, no links, no HTML.

## If something is wrong

Do not guess and do not post a partial write-up without saying so. Tell the commissioner what failed.
The League Clerk (the Claude that maintains the site) keeps these files; changes to them come from there.
