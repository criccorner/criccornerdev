# CricCorner on iOS (from Windows, using EAS cloud builds)

Bundle identifier: com.criccorner      Expo account: ashutoshjain22

## 1. app.json: add this inside the "expo" object (merge with what is already there)

    "ios": {
      "bundleIdentifier": "com.criccorner",
      "buildNumber": "1",
      "supportsTablet": false,
      "infoPlist": {
        "NSPhotoLibraryUsageDescription": "CricCorner uses your photos so you can add a profile picture, team logo or marketplace listing image.",
        "NSCameraUsageDescription": "CricCorner uses the camera so you can take a photo for your profile, team or marketplace listing.",
        "ITSAppUsesNonExemptEncryption": false
      }
    }

Keep your existing "version", "icon" and "android" settings. The icon must be 1024x1024 with no transparency.

## 2. Copy ios-setup/eas.json to the project root (next to app.json).

## 3. Commands (PowerShell, project root)

    npx eas-cli login                      # Expo account: ashutoshjain22
    npx eas-cli init                       # links the project (adds a projectId to app.json)
    npx eas-cli build -p ios --profile production
        # first time it asks for your Apple ID / password / 2-factor code and creates the certificates for you
    npx eas-cli submit -p ios --latest     # sends the build to App Store Connect

Then in App Store Connect: create the app (bundle id com.criccorner), add it to TestFlight, test on an iPhone,
fill in the listing, privacy label, age rating, screenshots and a working demo login for App Review, and submit.

## 4. Before submitting for review
- Run supabase/v36_moderation.sql in Supabase (report and block for chat and marketplace; Apple requires these).
- Account deletion already exists in the app (Profile -> Delete account); say where it is in the review notes.
- Privacy policy URL and support URL are required on the listing.
