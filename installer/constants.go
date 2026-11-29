/*
 * SPDX-License-Identifier: GPL-3.0
 * Vencord Installer, a cross platform gui/cli app for installing Vencord
 * Copyright (c) 2023 Vendicated and Vencord contributors
 */

package main

import (
	"vencordinstaller/buildinfo"
)

// Vencord Pro builds and installer builds live in the same repo, so each has its own fixed release tag.
// There is no mirror, so the fallback is the same url, which makes GetGithubRelease give up instead of retrying.
const ReleaseUrl = "https://api.github.com/repos/DG-925/ProCord/releases/tags/devbuild"
const ReleaseUrlFallback = ReleaseUrl
const InstallerReleaseUrl = "https://api.github.com/repos/DG-925/ProCord/releases/tags/installer"
const InstallerReleaseUrlFallback = InstallerReleaseUrl

var UserAgent = "VencordProInstaller/" + buildinfo.InstallerGitHash + " (https://github.com/DG-925/ProCord/tree/main/installer)"

var LinuxDiscordNames = []string{
	"Discord",
	"DiscordPTB",
	"DiscordCanary",
	"DiscordDevelopment",
	"discord",
	"discordptb",
	"discordcanary",
	"discorddevelopment",
	"discord-ptb",
	"discord-canary",
	"discord-development",
	// Flatpak
	"com.discordapp.Discord",
	"com.discordapp.DiscordPTB",
	"com.discordapp.DiscordCanary",
	"com.discordapp.DiscordDevelopment",
}
