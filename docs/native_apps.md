# SurveyKit Field native apps

The Android and iOS apps wrap the same offline field book as the web PWA. Survey maths, IndexedDB storage, zip import/export, and Google Drive sync stay in the web code. The native shells add the camera, photo library, GPS permission prompts, the system share sheet, and Google sign-in that works inside a WebView.

Bundle / application ID: `com.surveykit.field`

## What you need

- Node.js 24 or newer (`npx cap` refuses Node 22)
- Android Studio or the Android SDK (API 37) to build the APK
- A Mac with Xcode 16+ to build and sign the iOS app (Apple does not allow iOS device builds on Linux)

## Build the web assets

```bash
npm install
npm run build:www
npx cap sync
```

`npm run build:www` copies the field book into `www/` and injects the Capacitor plugin scripts. The GitHub Pages site keeps serving the files at the repo root.

## Android

```bash
npm run android:debug
```

The debug APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. Install it on a phone with USB debugging, or open `android/` in Android Studio and run it.

Release builds need your own signing key. Do not commit keystores.

## iOS

On a Mac:

```bash
npm install
npm run build:www
npx cap sync ios
npx cap open ios
```

In Xcode, pick your team, then run on a simulator or device. Archive from Xcode to submit to TestFlight or the App Store.

Linux can generate and sync the Xcode project. It cannot compile an `.ipa`.

## Google Drive on a phone

The web app uses a Google **Web** client ID. Native sign-in still uses that same Web client ID, and Google also needs platform clients in the same Cloud project:

1. Keep the existing Web client ID. Enter it in the app under Settings.
2. Create an **Android** OAuth client:
   - Package name: `com.surveykit.field`
   - SHA-1: the fingerprint of the key that signs the APK  
     Debug builds: `keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android`
3. Create an **iOS** OAuth client with bundle ID `com.surveykit.field`.
4. Put the iOS client ID in `ios/App/App/Info.plist` as `GIDClientID`.
5. Add a URL scheme whose value is the reversed iOS client ID (`com.googleusercontent.apps.…`).

Until those clients exist, the native apps still run fully offline. Zip import and export work without Drive. Drive connect will fail until the Google Cloud project matches the installed app.

The Drive scope stays `drive.file`: SurveyKit can only see files it created.

## Permissions

| Feature | Android | iOS |
| --- | --- | --- |
| Station photos | Camera, photo picker | Camera, photo library |
| Phone GPS on a GNSS row | Fine and coarse location | Location when in use |
| Project zip | System share sheet | System share sheet |
| Drive sync | Internet, Google account | Internet, Google account |

Projects stay in the app's IndexedDB store on the device, same as the PWA.
