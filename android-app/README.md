# Marko King — Native Live TV Android App (MX Player + Website API)

Native Kotlin Android application built strictly for watching Live TV channels using **Media3 ExoPlayer** with MX Player gestures and full integration with your **https://markoking.free.nf/** website backend (`api.php`).

## Key Architecture
- **MX Player-Style Native Player (`ExoPlayer` + `MxPlayerGestureView.kt`)**:
  - Left-side vertical swipe: Screen Brightness (`0%–100%`)
  - Right-side vertical swipe: Audio Volume (`0%–100%`)
  - Padlock Screen Lock, Aspect Ratio Resize (`Fit` / `Crop` / `Stretch`), Quality Selector (`Auto` / `High (HD)` / `Normal` / `Low` / `Fast`), Landscape Fullscreen, In-Player Channel Drawer, and Picture-in-Picture.
- **Website API + AES Challenge Client (`MarkoApiClient.kt`)**:
  - Automatically solves InfinityFree's AES-128-CBC `__test` challenge in native Kotlin.
  - Syncs Live Channels (`api.php?action=get_channels`), Auto-Updates (`api.php?action=check_version`), Users (`api.php` POST/GET), Admin Broadcast Popups (`api.php?action=check_popups` & `mark_read`), and Support Chat (`api.php?action=get_chat` & `send_chat`).
- **Offline Data Persistence (`LocalStore.kt`)**:
  - Saves channels, version, network (`Jazz TV` / `Zong TV`), recent channel order, user ID/name, and admin notifications locally in `SharedPreferences`.

## Build Release APK / Play Store AAB
1. Open `android-app/` in Android Studio (JDK 17, Android SDK 35).
2. Run `gradle assembleRelease` or `gradle bundleRelease` (or push to GitHub to run `.github/workflows/build-apk.yml`).
