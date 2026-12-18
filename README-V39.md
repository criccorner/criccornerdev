# CricCorner v39 patch

Apply on top of v38: unzip over your project (same folders), then:

```powershell
npx expo install @react-native-ml-kit/text-recognition expo-document-picker
```
Then raise `android.versionCode` (and the version text in App.js), and make a NEW build (two native libraries were added, so an OTA/web-only update is not enough for screenshot reading). Run these in the Supabase SQL Editor, once each:

1. `supabase/v39_match_views.sql`  (view counter)
2. `supabase/v39_other_stats.sql`  (Other Stats)

## What's in it
- DLS: par score / target / revised target on the scorecard and while scoring (2nd innings), "Result by DLS" in Match tools. Approximation of the Standard Edition (not ICC's licensed software), labelled as such.
- Match tools (🛠): penalty runs, reduce overs (before the match or mid-match), end match with confirmation + reason (Abandoned or Result by DLS). Abandoned tournament matches share the points.
- Ball type (Tennis default, Leather, Tape ball, Plastic, Rubber) and pitch type (Mat, Turf, Indoor Turf, Backyard). Old matches count as Tennis.
- Edit match details after the match finished (date, time, venue, city, ball, pitch).
- Matches tabs sorted: Completed by date played (newest first), Scheduled by date (upcoming first, overdue after).
- 👁 views counter at the top of the scorecard.
- Quick Match for new users (no teams yet): "Schedule Match" or "Quick Match". Players are "A Player 1", "B Player 1"...; double-tap any player name (scorecard, live scoring) to rename.
- Home: "Get started in 5 steps" checklist replaces the quick actions (Leaderboard link kept).
- Other Stats (My Stats tab): upload from screenshots (read on the phone) or CSV, check/correct, tiles per Batting/Bowling/Fielding/Captain, uploads table with delete. Only numbers are saved.
- Lists show 10 rows with "Show 10 more": Players, Teams, Matches, Tournaments, Find screens, Chat list, Leaderboard, Marketplace, admin lists.
- Scorecard: "c ?" / "c Fielder b Bowler" now always names the bowler; retired hurt does not count a ball.

## Notes
- Paging is on screen only; the app still downloads all records to the phone (server-side paging would need a redesign).
- OCR needs the new build; on the web, use CSV or type the numbers.
- Chat keyboard fix is the v38 keyboard-controller change; tell me if it still misbehaves after the v38 build.
