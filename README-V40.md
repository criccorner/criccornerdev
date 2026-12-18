# CricCorner v40 patch (on top of v39)

1. Run `supabase/v40_match_views.sql` in the Supabase SQL Editor (it replaces the v39 view counter; the old table held no real data).
2. Unzip over the project, raise versionCode, build. No new native libraries.

- Views: every opening of a scorecard counts, the same person again too. One call counts and returns the total.
- DLS strip: white background.
- Chat: composer now sits above the Android system buttons (edge-to-edge), so the text box is visible.
- Penalty / Match tools: the screen no longer shakes when the keyboard opens.
- DLS needs 5 overs in the 2nd innings (games of 20 overs or fewer) or 20 overs (21 to 50 overs). Below that "Result by DLS" is disabled and the match ends as No result (points shared).
- Other Stats screenshots: numbers are matched to labels by position on the screenshot, so Runs, 4s, 6s etc. no longer get swapped.
- Lists: your own data first; Players and Teams A to Z after; Matches yours first, then by date (Scheduled by date, Completed by date played).
