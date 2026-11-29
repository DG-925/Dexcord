# ProCord

A pack of [Vencord](https://github.com/Vendicated/Vencord) userplugins that make Discord faster and give you more control over your voice.

## Plugins

### ⚡ AntiLag
A button in Discord's title bar that keeps Discord light and responsive.

- Live RAM / CPU stats and a freeze (lag) meter
- **Free RAM** and **Clear cache** in one click
- Potato mode, hardware acceleration toggle, and performance tweaks
- Auto features: scheduled cleaning, auto-reload when memory gets too high, background throttling
- Dashboard with charts of RAM, CPU and freezes over time

### 🎚️ VoiceMeeter
A built-in voice mixer. Nothing extra to install.

- Mic level meter and a gear button in the voice panel
- Mixer window for your mic (device, sensitivity, Krisp / noise / echo / auto gain, input volume, mute, deafen)
- Output device, output volume and "duck other apps"
- A column for every person in the call: volume, pan (left / right), mute and a live speaking meter
- Optional: control a real [Voicemeeter](https://vb-audio.com/Voicemeeter/) install (strips, buses, routing, meters) if you have one

## Install

These are Vencord **userplugins**, so you need to build Vencord from source.

1. Clone and set up Vencord: <https://docs.vencord.dev/installing/>
2. Copy the folders from `plugins/` into `Vencord/src/userplugins/`
3. Build and inject:
   ```powershell
   pnpm build
   pnpm inject
   ```
4. Fully quit Discord (from the tray icon) and reopen it.
5. Turn the plugins on in **Settings → Vencord → Plugins**.

> Plugins with a `native.ts` (AntiLag's Free RAM, the Voicemeeter bridge) need a full Discord restart after every rebuild, not just Ctrl+R.

## License

GPL-3.0-or-later, same as Vencord.
