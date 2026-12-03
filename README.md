<div align="center">

# Dexcord

**Discord, but better.** Faster, more private, and packed with features Discord doesn't have.

[![Download](https://img.shields.io/badge/Download-DexcordInstaller.exe-2563eb?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/DG-925/ProCord/releases/tag/installer)

[![Build](https://img.shields.io/github/actions/workflow/status/DG-925/ProCord/build.yml?branch=main&label=build&style=flat-square)](https://github.com/DG-925/ProCord/actions)
[![License](https://img.shields.io/badge/license-GPL--3.0-blue?style=flat-square)](LICENSE)
![Plugins](https://img.shields.io/badge/plugins-390%2B-60a5fa?style=flat-square)
![Arabic](https://img.shields.io/badge/عربي-supported-22d3ee?style=flat-square)

[Features](#-features) · [Install](#-install) · [FAQ](#-faq) · [Report a problem](https://github.com/DG-925/ProCord/issues)

</div>

---

## Why Dexcord?

- **🚀 Faster Discord.** Free RAM in one click, clear the cache, unload servers you aren't using and turn on Potato Mode for slow PCs.
- **🧩 390+ plugins.** Everything from Vencord and Equicord, plus Dexcord's own.
- **🏠 One home for everything.** Dexcord Home puts your plugins, profiles, shortcuts, privacy and speed tools on one page.
- **🔄 No restarts.** Most plugins turn on and off straight away.
- **🇸🇦 Arabic built in.** Plugin names, descriptions and settings in Arabic with one click.
- **🔁 Updates itself.** New features arrive automatically.

## ✨ Features

These are Dexcord's own plugins. You also get every plugin from Vencord and Equicord.

### 🎙️ Voice

| Plugin | What it does |
| --- | --- |
| **VoiceMeeter** | A mixer next to your camera and screen share buttons. Set volume, pan, mute and solo for everyone in the call, tune your mic, and save presets. It can also control a real [Voicemeeter](https://vb-audio.com/Voicemeeter/) install. |
| **ScrollVolume** | Hold Shift and scroll over someone in voice to change their volume. |
| **WhoDidIt** | Tells you who server muted, deafened, moved or disconnected you. |

### 💬 Friends and apps

| Plugin | What it does |
| --- | --- |
| **WhatsApp, Instagram, TikTok and X** | Open each one in a popup window without leaving Discord. Log in once and stay logged in. |
| **LastSeen** | See when a friend was last online. |
| **NameHistory** | See your friends' old usernames and display names. |
| **RecentProfiles** | A list of the profiles you opened lately. |
| **FriendsSorter** | Sort your friends by name, status, who you talked to recently or newest. |
| **BioSwitcher** | Save several bios and switch between them in one click. |

### 🔒 Privacy

| Plugin | What it does |
| --- | --- |
| **ScreenshotBlur** | Press Ctrl+Shift+B to blur names, pictures and mentions before a screenshot. |
| **PanicButton** | Press Ctrl+Alt+P anywhere, even in a game, to hide Discord, mute your mic and go to the Friends page. |
| **PasscodeLock** | Lock Discord with a passcode. |
| **BusyWhenStreaming** | Switches you to Do Not Disturb while you share your screen. |

### ⚡ Speed

| Plugin | What it does |
| --- | --- |
| **AntiLag** | Live RAM and CPU stats, a freeze meter, Free RAM, Clear Cache, Potato Mode and automatic cleaning. |
| **ServerSleep** | Frees memory by unloading servers you haven't opened in a while. They come back when you open them. |
| **DataSaver** | Turns off cameras, stream previews and GIFs to use less internet. |

### 🛠️ Tools

| Plugin | What it does |
| --- | --- |
| **DiscordStatus** | Is it Discord or your internet? Shows which parts of Discord are down, your ping, planned maintenance and a link to Downdetector. Notifies you when Discord breaks and when it's fixed. |
| **WeatherWidget** | The weather for your city in the title bar, with a 3-day forecast. |
| **Theme Library** | Browse themes from the Vencord and BetterDiscord stores and install them in one click. |

### 🏠 Dexcord itself

- **Dexcord Home:** one settings page with tabs for your Dexcord plugins, plugin profiles (like Gaming or Study), shortcuts, performance, privacy, language, backups, plugin health and reporting a problem.
- **Dexcord menu:** one tidy button in the title bar for WhatsApp, Instagram, TikTok, X, Discord status, AntiLag, recent profiles and WhoDidIt. A dot on it tells you when something needs a look.
- **Dexcord Updates:** every update, with its date and time.
- **Dexcord badge:** a badge on the profiles of people listed in [`badges/badges.json`](badges/badges.json). Only Dexcord users see it.
- **عربي / English:** plugin names, descriptions and settings in Arabic, translations from [BRQCord](https://github.com/Qwwc/BRQCord). ArabicUI translates Discord itself.

Also included from [viciouscal/Vencord](https://github.com/viciouscal/Vencord): SmoothType, BetterNotesBox and FollowUser.

## 📥 Install

1. Download **[DexcordInstaller.exe](https://github.com/DG-925/ProCord/releases/tag/installer)**.
2. Run it. If Windows warns you, click **More info**, then **Run anyway**. It warns about every program that isn't signed.
3. Pick your Discord (Stable, PTB or Canary) and press **Install**.
4. Open Discord. You'll find everything under **Settings → Dexcord Home**.

To update, repair or remove Dexcord, run the installer again.

## ❓ FAQ

<details>
<summary><b>Will my Vencord settings carry over?</b></summary>

Yes. Dexcord uses the same settings folder as Vencord, so your plugins and settings stay.
</details>

<details>
<summary><b>How do I update?</b></summary>

Dexcord updates itself. You can also check from **Settings → Dexcord Updater**, or from the Home tab in Dexcord Home.
</details>

<details>
<summary><b>Can I get banned for using it?</b></summary>

Client mods are against Discord's Terms of Service, but there are no known cases of people being banned just for using one. Every plugin in Dexcord is safe to use. If your account is very important to you, keep that risk in mind, and don't post screenshots showing Dexcord in servers that ban mods.
</details>

<details>
<summary><b>Something broke after a Discord update. What do I do?</b></summary>

Open **Dexcord Home → Health**. It shows which plugins stopped working and lets you turn them off. Use **Report a Problem** to tell us, and Dexcord adds your version and plugin list for you.
</details>

<details>
<summary><b>How do I remove it?</b></summary>

Run the installer, pick your Discord and press **Uninstall**.
</details>

## 🧑‍💻 For developers

<details>
<summary>Build from source</summary>

```sh
git clone https://github.com/DG-925/ProCord
cd ProCord
pnpm install
pnpm build
pnpm inject
```

The installer's source is in [`installer/`](installer). See that folder's README to build it.
</details>

<details>
<summary>Releases</summary>

GitHub Actions builds everything when `main` changes:

- [`devbuild`](https://github.com/DG-925/ProCord/releases/tag/devbuild): the files the installer and the updater download (`.github/workflows/build.yml`).
- [`installer`](https://github.com/DG-925/ProCord/releases/tag/installer): `DexcordInstaller.exe`, `DexcordInstallerCli.exe` and a Linux CLI (`.github/workflows/installer.yml`).
</details>

<details>
<summary>Merging updates from Equicord</summary>

Dexcord follows Equicord, which follows Vencord:

```sh
git remote add equicord https://github.com/Equicord/Equicord.git
git fetch equicord
git merge equicord/main
```
</details>

## 📜 Credits and license

Dexcord is GPL-3.0-or-later, like everything it's built on:

- [Equicord](https://github.com/Equicord/Equicord) by the Equicord team
- [Vencord](https://github.com/Vendicated/Vencord) and its [installer](https://github.com/Vencord/Installer) by Vendicated and contributors
- Arabic translations from [BRQCord](https://github.com/Qwwc/BRQCord) by Qwwc

Dexcord isn't affiliated with or endorsed by Vencord, Equicord or Discord. Discord is a trademark of Discord Inc. and is only mentioned to describe what Dexcord works with.
