# CricCorner v41 patch (includes v40; unzip over the project)

Run `supabase/v40_match_views.sql` once if you haven't. No new native libraries; raise versionCode and build.

- 👁 views now show on the live scoring screen too (refreshes every 20 s while live); the scorecard counts each opening.
- DLS strip is two lines.
- Other Stats, captain: Won / Lost worked out from Win % / Loss % (e.g. 171 matches, 58.82% / 41.18% = 100 won, 70 lost) and never above the matches played; saving is blocked if Won + Lost > Matches.
- Chat: the text box is lifted above the keyboard by measuring the keyboard itself (no longer depends on the keyboard library). Same fix for the Match tools (penalty reason) window.
- Live scoring: Striker / Non-striker / Bowler names are left aligned.
