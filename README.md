# Vencord Pro

A Discord client mod based on [Vencord](https://github.com/Vendicated/Vencord), with extra built-in plugins and an Arabic interface.

## What's different from Vencord

- **⚡ AntiLag**: a title bar button with live RAM / CPU stats, a freeze meter, one-click Free RAM and Clear cache, potato mode and auto-cleaning.
- **🎚️ VoiceMeeter**: a built-in voice mixer with a mic meter, per-person volume and pan, output device control and optional control of a real [Voicemeeter](https://vb-audio.com/Voicemeeter/) install.
- **🇸🇦 ArabicDiscord**: translates Discord's whole interface into Arabic, with RTL layout, Arabic fonts and localized dates. By [7madh](https://github.com/7madh1/ArabicDiscord).
- **عربي / English toggle** on the Plugins page: plugin names, descriptions and settings in Arabic. Translations from [BRQCord](https://github.com/Qwwc/BRQCord).
- Its own installer and updater, which download builds from this repo.

## Install (Windows)

1. Download **VencordProInstaller.exe** from the [installer release](https://github.com/DG-925/ProCord/releases/tag/installer).
2. Run it. Windows SmartScreen may warn you because the exe isn't signed: click **More info → Run anyway**.
3. Pick your Discord (Stable, PTB or Canary) and press **Install**.
4. Open Discord and go to **Settings → Vencord Pro → Plugins**. Use the **عربي** button for the Arabic interface and turn on **ArabicDiscord** to translate Discord itself.

Running the installer again updates or uninstalls Vencord Pro. Vencord Pro also updates itself from **Settings → Vencord Pro Updater**.

> Vencord Pro replaces Vencord on the Discord install you pick and uses the same settings folder, so your existing Vencord settings carry over.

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

- [`devbuild`](https://github.com/DG-925/ProCord/releases/tag/devbuild): the Vencord Pro files the installer and the updater download (`.github/workflows/build.yml`).
- [`installer`](https://github.com/DG-925/ProCord/releases/tag/installer): `VencordProInstaller.exe`, `VencordProInstallerCli.exe` and a Linux CLI (`.github/workflows/installer.yml`).

## Staying up to date with Vencord

```sh
git remote add upstream https://github.com/Vendicated/Vencord.git
git fetch upstream
git merge upstream/main
```

## Credits and license

Vencord Pro is GPL-3.0-or-later, like everything it's built from: [Vencord](https://github.com/Vendicated/Vencord) and its [installer](https://github.com/Vencord/Installer) by Vendicated and contributors, [ArabicDiscord](https://github.com/7madh1/ArabicDiscord) by 7madh, and the Arabic translations from [BRQCord](https://github.com/Qwwc/BRQCord) by Qwwc. Vencord Pro isn't affiliated with or endorsed by the Vencord project.

## Disclaimer

Discord is trademark of Discord Inc. and solely mentioned for the sake of descriptivity.
Mention of it does not imply any affiliation with or endorsement by Discord Inc.

<details>
<summary>Using Vencord Pro violates Discord's terms of service</summary>

Client modifications are against Discord’s Terms of Service.

However, Discord is pretty indifferent about them and there are no known cases of users getting banned for using client mods! So you should generally be fine as long as you don’t use any plugins that implement abusive behaviour. But no worries, all inbuilt plugins are safe to use!

Regardless, if your account is very important to you and it getting disabled would be a disaster for you, you should probably not use any client mods (not exclusive to Vencord), just to be safe

Additionally, make sure not to post screenshots with Vencord Pro in a server where you might get banned for it

</details>
