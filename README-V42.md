# CricCorner v42 patch (17 files; unzip over the project after v41)

Run `supabase/v42_player_other_stats.sql` once in Supabase (and v40 / v39 SQL if you haven't). Raise `android.versionCode`, then build. No new native libraries.

1. **Other Stats on a player's profile.** A new "Other stats" tab next to Stats and Analytics, read-only (Batting / Bowling / Fielding / Captain tiles, and a picker when the player added more than one upload). It shows only for a player who has a registered account (confirmed email or mobile number). The table stays private; a database function returns just the numbers.
2. **Delete confirmation.** Shows both teams, the date and the status. A completed match gets a stronger warning (with its result) and a second "Last check" box.
3. **Completed matches are deleted only from their scorecard.** The Delete link on the Matches list no longer appears for completed matches (the list says so).
4. **Recycle Bin.**
   - **Everyone: Profile > "Recycle Bin (30 days)".** A table of what you deleted in the last 30 days (players, teams, tournaments, matches), each with a Restore button and the days left. After 30 days a record drops off the list; contact CricCorner Support to restore older ones (the screen links the support email). Restoring puts a match back in its tournament and a tournament's matches back; links to things that no longer exist are dropped. A match can't be restored while one of its teams is deleted (restore the team first).
   - **Admin: no bin of other people's records.** Admin Panel > All players, teams & tournaments now searches deleted records too (SHOW: Active + deleted / Active / Deleted; type chips now include Match). A deleted row has a red "Deleted <date> · tap to restore" line; tapping it offers Restore. No time limit for admins.
   - The old "Recycle Bin" link on the Matches tab is gone (use Profile).
5. **Renaming.**
   - Double-tap rename works only for placeholders the app made in Quick Match ("A Player 1") that have no mobile or email. A registered player's name never opens the editor, and a placeholder stops being renameable once a mobile or email is added. Enforced in the screen, the permission guard and the data layer (admins too).
   - A team's name can be changed only by its owner (or an admin). If the team has no owner, or its owner is a player with no mobile/email, the person who created it counts as the owner. Others see the name read-only on Edit Team.
