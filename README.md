# ProCord

A Discord client mod based on [Equicord](https://github.com/Equicord/Equicord) and [Vencord](https://github.com/Vendicated/Vencord), with about 390 plugins: everything from Vencord and Equicord, plus ProCord's own plugins and Arabic plugin settings.

## ProCord's own plugins

- **⚡ AntiLag**: a title bar button with live RAM / CPU stats, a freeze meter, one-click Free RAM and Clear cache, potato mode and auto-cleaning.
- **🎚️ VoiceMeeter**: a mixer button next to camera and screen share in the voice panel. It opens a mixer for your mic (voice activity or push to talk, noise and echo options), your output, and everyone in the call: volume, pan, mute and solo per person, search, sorting, mute all, reset all and saved presets. It can also control a real [Voicemeeter](https://vb-audio.com/Voicemeeter/) install.
- **💬 WhatsApp, Instagram, TikTok and X**: one plugin each. Each adds a button to the title bar that opens the site in a popup window. Log in once and the login is saved.
- **🕒 LastSeen**: shows when a friend was last online, in their profile, when you right-click them, and with `/lastseen`. It's recorded while your Discord is open and only works for friends.
- **😴 ServerSleep**: frees memory by unloading messages from servers you haven't opened in a while (15 minutes by default). They load again when you open the server. The server you're looking at and the one you're in voice in never sleep.
- **🫥 ScreenshotBlur**: press Ctrl+Shift+B to blur names, profile pictures, server icons and mentions, so screenshots are safe to share.
- **🚨 PanicButton**: press Ctrl+Alt+P anywhere, even in a game, to hide Discord and its popups, mute your mic and switch to the Friends page. Press it again to bring everything back.
- **👥 FriendsSorter**: sort your friends list by name, status, who you talked to recently, or newest friends.
- **🔴 BusyWhenStreaming**: Do Not Disturb while you share your screen, then your status goes back.
- **🌤️ WeatherWidget**: the weather for your city in the title bar, with a 3-day forecast (data from Open-Meteo).
- **📝 BioSwitcher**: save several bios and switch between them in one click, or with `/bio`.
- **🪪 NameHistory**: your friends' old usernames and display names, in their profile and when you right-click them.
- **📉 DataSaver**: turns off other people's cameras for you, hides stream previews and stops GIFs and animations, to use less internet.
- **From [viciouscal/Vencord](https://github.com/viciouscal/Vencord)**: PasscodeLock (lock Discord with a passcode), SmoothType (smooth typing caret), ArabicUI (Arabic for Discord's interface), BetterNotesBox and FollowUser.
- **👀 RecentProfiles**: a list of the profiles you opened lately, from the clock button in the title bar.
- **🔨 WhoDidIt**: tells you who server muted, deafened, moved or disconnected you, from the audit log. The history opens from the button next to your mute and deafen buttons.
- **🖱️ ScrollVolume**: hold Shift and scroll over someone in a voice channel to change their volume.
- **🚦 DiscordStatus**: a button in the title bar with a coloured dot showing if Discord is down. Opens a window with every part of Discord (API, voice, messages and more), current problems, planned maintenance, your ping to Discord and a link to Downdetector, so you know if it is Discord or your internet. Notifies you when Discord breaks and when it is fixed.
- **🏠 ProCord Home**: one settings page with tabs for your ProCord plugins, plugin profiles, shortcuts, performance, privacy, language, backups, plugin health and reporting a problem.
- **🏅 ProCord badge**: a badge on the profiles of the people listed in [`badges/badges.json`](badges/badges.json). Edit that file to add or remove people, no update needed. Only ProCord users see it.
- **📜 ProCord Updates**: a page in settings listing every ProCord update with its date and time.
- **🎨 Theme Library**: a Theme Library page in settings with themes from the Vencord and BetterDiscord theme stores. Press Install and the theme is on.
- **عربي / English toggle** on the Plugins page: plugin names, descriptions and settings in Arabic. Translations from [BRQCord](https://github.com/Qwwc/BRQCord).
- Its own installer and updater, which download builds from this repo.

## Install (Windows)

1. Download **ProCordInstaller.exe** from the [latest release](https://github.com/DG-925/ProCord/releases/latest).
2. Run it. Windows SmartScreen may warn you because the exe isn't signed: click **More info → Run anyway**.
3. Pick your Discord (Stable, PTB or Canary) and press **Install**.
4. Open Discord and go to **Settings → ProCord → Plugins**. Use the **عربي** button to see plugin names and settings in Arabic, and open **Theme Library** to add themes.

Running the installer again updates or uninstalls ProCord. ProCord also updates itself from **Settings → ProCord Updater**.

> ProCord replaces Vencord on the Discord install you pick and uses the same settings folder, so your existing Vencord settings carry over.

## Build from source

```sh
git clone https://github.com/DG-925/ProCord
cd ProCord
pnpm install
pnpm build
pnpm inject
```

The installer's source is in [`installer/`](installer). To build it yourself, see that folder's README.

## Releases

GitHub Actions builds everything when `main` changes:

- [`devbuild`](https://github.com/DG-925/ProCord/releases/tag/devbuild): the ProCord files the installer and the updater download (`.github/workflows/build.yml`).
- [`installer`](https://github.com/DG-925/ProCord/releases/tag/installer): `ProCordInstaller.exe`, `ProCordInstallerCli.exe` and a Linux CLI (`.github/workflows/installer.yml`).

## Staying up to date

ProCord merges updates from Equicord, which itself follows Vencord:

```sh
git remote add equicord https://github.com/Equicord/Equicord.git
git fetch equicord
git merge equicord/main
```

## Credits and license

ProCord is GPL-3.0-or-later, like everything it's built from: [Equicord](https://github.com/Equicord/Equicord) by the Equicord team, [Vencord](https://github.com/Vendicated/Vencord) and its [installer](https://github.com/Vencord/Installer) by Vendicated and contributors, and the Arabic translations from [BRQCord](https://github.com/Qwwc/BRQCord) by Qwwc. ProCord isn't affiliated with or endorsed by the Vencord or Equicord projects.

## Disclaimer

Discord is trademark of Discord Inc. and solely mentioned for the sake of descriptivity.
Mention of it does not imply any affiliation with or endorsement by Discord Inc.

<details>
<summary>Using ProCord violates Discord's terms of service</summary>

Client modifications are against Discord’s Terms of Service.

However, Discord is pretty indifferent about them and there are no known cases of users getting banned for using client mods! So you should generally be fine as long as you don’t use any plugins that implement abusive behaviour. But no worries, all inbuilt plugins are safe to use!

Regardless, if your account is very important to you and it getting disabled would be a disaster for you, you should probably not use any client mods (not exclusive to Vencord), just to be safe

Additionally, make sure not to post screenshots with ProCord in a server where you might get banned for it

</details>
