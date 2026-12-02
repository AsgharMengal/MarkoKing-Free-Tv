MarkoKING Live Tv — Complete Free-Hosting Safe Website, API & Admin Suite (v4.5)
===================================================================================

What's New in v4.5 (InfinityFree & Free PHP Hosting Ready):
- Exact Mobile App Theme on Mobile Browsers (#000000 black, #111318 cards, #00FFFF cyan, #E50914 PLAYING badge, sticky player, 5-tab bottom bar)
- Auto Device Detection: Automatically opens Mobile App Mode on phones and PC Smart TV Mode on desktops
- First-Time Account IP Capture: Automatically detects & displays Mobile/PC IP address when creating a new account and saves device + user data
- Watch-Time Leaderboard in Admin Panel: Tracks live user watch time and automatically sorts the top-watching users #1 at the top of the list
- Stateless HMAC Admin Tokens + Base64 WAF-Safe Admin Writes (prevents InfinityFree ModSecurity 403 blocks)

Files to Upload to htdocs/ (or public_html/):
1. api.php
2. index.php
3. admin.php

Quick Setup:
1. Upload api.php, index.php, and admin.php into your hosting `htdocs/` folder.
2. Keep your existing `channels.json` in `htdocs/` (api.php imports it automatically!).
3. Open `https://markoking.free.nf/` on Mobile (behaves like Mobile App) or PC (PC Smart TV Mode).
4. Open `https://markoking.free.nf/admin.php`:
   - Default Password: `markoking2026`
   - Default API Admin Key: `markoking-admin-2026`
   - View top-watching users on the Users & Watch Leaderboard tab and change your password in Users & Security.
