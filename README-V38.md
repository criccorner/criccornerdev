# CricCorner v38

1. Invite link is now a real web link (https://criccorner.github.io/criccornerdev/join.html?t=...&c=...) so WhatsApp makes it tappable. Deploy `site/join.html` with your GitHub Pages site.
2. Team invitations show in the bell / Notifications ("TEAM INVITATIONS", with Accept / Decline) for the invited player.
3. Batting order: a batter picked by mistake at the start (then replaced) no longer keeps the opener's place; the real opener is listed second, the batter who comes in later is listed when he comes in.
4. Retiring a batter ("Retired Hurt") is not a delivery any more: no ball is counted for the over, the bowler or the batter, no runs, no strike change, and the bowler is not credited. Matches already scored are recalculated the same way.
5. New CricCorner Leaderboard (Home > Quick actions, and Profile menu): batting, bowling and fielding across every scored match, ranked.
6. Admin Panel now scrolls, so "User activity log" (the last row) is reachable on phones.
7. Chat message box: uses react-native-keyboard-controller (see below) instead of hand-made keyboard maths.

## One-time install (PowerShell, in the project folder) - needed for item 7
    npx expo install react-native-keyboard-controller react-native-reanimated react-native-worklets
Then, as for any release: raise android.versionCode, `npx expo prebuild --platform android --clean`, `node scripts/harden-android.js`, build.
iOS: `npx eas-cli build -p ios --profile production` (the build number goes up by itself).
