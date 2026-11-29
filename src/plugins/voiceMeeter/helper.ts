/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// Small C# bridge to Voicemeeter's official Remote API (VoicemeeterRemote64.dll).
// native.ts compiles it once with the C# compiler that ships with Windows (.NET Framework 4),
// then runs it as a child process of Discord's main process. It talks newline-delimited JSON over stdio.
//
// stdin commands:  "S <param> <float>"  set a parameter
//                  "L"                  emit current levels once
//                  "P"                  emit all parameters
// stdout messages: {"t":"status",...} {"t":"params",...} {"t":"levels",...}

export const HELPER_CSHARP = String.raw`
using System;
using System.Collections.Concurrent;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public static class VMBridge {
    [DllImport("kernel32", CharSet = CharSet.Unicode)] static extern IntPtr LoadLibrary(string path);
    [DllImport("VoicemeeterRemote64.dll")] static extern int VBVMR_Login();
    [DllImport("VoicemeeterRemote64.dll")] static extern int VBVMR_Logout();
    [DllImport("VoicemeeterRemote64.dll")] static extern int VBVMR_GetVoicemeeterType(out int type);
    [DllImport("VoicemeeterRemote64.dll")] static extern int VBVMR_IsParametersDirty();
    [DllImport("VoicemeeterRemote64.dll", CharSet = CharSet.Ansi)] static extern int VBVMR_GetParameterFloat(string name, out float value);
    [DllImport("VoicemeeterRemote64.dll", CharSet = CharSet.Ansi)] static extern int VBVMR_SetParameterFloat(string name, float value);
    [DllImport("VoicemeeterRemote64.dll")] static extern int VBVMR_GetParameterStringW([MarshalAs(UnmanagedType.LPStr)] string name, [MarshalAs(UnmanagedType.LPWStr)] StringBuilder value);
    [DllImport("VoicemeeterRemote64.dll")] static extern int VBVMR_GetLevel(int type, int channel, out float value);

    static int hwStrips, virtStrips, buses;
    static string[] busNames;
    static readonly CultureInfo Inv = CultureInfo.InvariantCulture;
    static readonly object outLock = new object();

    static readonly string[] StripFloats = { "Gain", "Mute", "Solo", "Mono", "Comp", "Gate", "Pan_x", "Pan_y", "Color_x", "Color_y", "fx_x", "fx_y", "EQGain1", "EQGain2", "EQGain3" };
    static readonly string[] BusFloats = { "Gain", "Mute", "Mono", "EQ.on" };

    static void Emit(string json) { lock (outLock) { Console.Out.WriteLine(json); Console.Out.Flush(); } }

    static string Esc(string s) {
        var sb = new StringBuilder();
        foreach (char c in s) {
            if (c == '"' || c == '\\') sb.Append('\\').Append(c);
            else if (c < 32) sb.Append(' ');
            else sb.Append(c);
        }
        return sb.ToString();
    }

    static string F(float v) { return float.IsNaN(v) || float.IsInfinity(v) ? "null" : v.ToString("0.####", Inv); }

    static string GetFloat(string name) {
        float v;
        return VBVMR_GetParameterFloat(name, out v) == 0 ? F(v) : "null";
    }

    static string GetString(string name) {
        var sb = new StringBuilder(512);
        return VBVMR_GetParameterStringW(name, sb) == 0 ? "\"" + Esc(sb.ToString()) + "\"" : "null";
    }

    static bool Setup() {
        int type;
        if (VBVMR_GetVoicemeeterType(out type) != 0) return false;
        if (type == 1) { hwStrips = 2; virtStrips = 1; buses = 2; busNames = new[] { "A1", "B1" }; }
        else if (type == 2) { hwStrips = 3; virtStrips = 2; buses = 5; busNames = new[] { "A1", "A2", "A3", "B1", "B2" }; }
        else if (type == 3) { hwStrips = 5; virtStrips = 3; buses = 8; busNames = new[] { "A1", "A2", "A3", "A4", "A5", "B1", "B2", "B3" }; }
        else return false;
        Emit("{\"t\":\"status\",\"ok\":true,\"type\":" + type + "}");
        return true;
    }

    static void EmitParams() {
        var sb = new StringBuilder("{\"t\":\"params\",\"hwStrips\":" + hwStrips + ",\"busNames\":[");
        for (int b = 0; b < busNames.Length; b++) sb.Append(b > 0 ? "," : "").Append("\"" + busNames[b] + "\"");
        sb.Append("],\"strips\":[");
        for (int i = 0; i < hwStrips + virtStrips; i++) {
            string p = "Strip[" + i + "].";
            sb.Append(i > 0 ? "," : "").Append("{");
            foreach (var f in StripFloats) sb.Append("\"" + f + "\":" + GetFloat(p + f) + ",");
            foreach (var b in busNames) sb.Append("\"" + b + "\":" + GetFloat(p + b) + ",");
            sb.Append("\"Label\":" + GetString(p + "Label") + ",\"device\":" + GetString(p + "device.name") + "}");
        }
        sb.Append("],\"buses\":[");
        for (int i = 0; i < buses; i++) {
            string p = "Bus[" + i + "].";
            sb.Append(i > 0 ? "," : "").Append("{");
            foreach (var f in BusFloats) sb.Append("\"" + f + "\":" + GetFloat(p + f) + ",");
            sb.Append("\"Label\":" + GetString(p + "Label") + ",\"device\":" + GetString(p + "device.name") + "}");
        }
        sb.Append("]}");
        Emit(sb.ToString());
    }

    static float Level(int type, int ch) {
        float v;
        return VBVMR_GetLevel(type, ch, out v) == 0 ? v : 0f;
    }

    static void EmitLevels() {
        var sb = new StringBuilder("{\"t\":\"levels\",\"strips\":[");
        int ch = 0;
        for (int i = 0; i < hwStrips + virtStrips; i++) {
            // post-fader levels; hardware strips are stereo, virtual strips have 8 channels (first two are L/R)
            sb.Append(i > 0 ? "," : "").Append("[" + F(Level(1, ch)) + "," + F(Level(1, ch + 1)) + "]");
            ch += i < hwStrips ? 2 : 8;
        }
        sb.Append("],\"buses\":[");
        for (int i = 0; i < buses; i++)
            sb.Append(i > 0 ? "," : "").Append("[" + F(Level(3, i * 8)) + "," + F(Level(3, i * 8 + 1)) + "]");
        sb.Append("]}");
        Emit(sb.ToString());
    }

    public static void Main(string[] args) { Run(args[0]); }

    public static void Run(string dllPath) {
        if (LoadLibrary(dllPath) == IntPtr.Zero) { Emit("{\"t\":\"status\",\"ok\":false,\"error\":\"Couldn't load VoicemeeterRemote64.dll\"}"); return; }
        int login = VBVMR_Login();
        if (login < 0) { Emit("{\"t\":\"status\",\"ok\":false,\"error\":\"Voicemeeter login failed (" + login + ")\"}"); return; }

        var queue = new ConcurrentQueue<string>();
        var reader = new Thread(() => {
            string line;
            while ((line = Console.In.ReadLine()) != null) queue.Enqueue(line);
            Environment.Exit(0); // Discord went away
        });
        reader.IsBackground = true;
        reader.Start();

        bool ready = false;
        int tick = 0;
        while (true) {
            if (!ready) {
                if (tick % 66 == 0) {
                    ready = Setup();
                    if (!ready) Emit("{\"t\":\"status\",\"ok\":false,\"error\":\"Voicemeeter isn't running\"}");
                    else { VBVMR_IsParametersDirty(); EmitParams(); }
                }
            } else {
                string cmd;
                while (queue.TryDequeue(out cmd)) {
                    if (cmd == "L") EmitLevels();
                    else if (cmd == "P") EmitParams();
                    else if (cmd.StartsWith("S ")) {
                        var parts = cmd.Split(' ');
                        float v;
                        if (parts.Length == 3 && float.TryParse(parts[2], NumberStyles.Float, Inv, out v)) VBVMR_SetParameterFloat(parts[1], v);
                    }
                }
                int dirty = VBVMR_IsParametersDirty();
                if (dirty == 1) EmitParams();
                else if (dirty < 0) { ready = false; tick = 0; continue; } // Voicemeeter closed
            }
            tick++;
            Thread.Sleep(15);
        }
    }
}
`;

