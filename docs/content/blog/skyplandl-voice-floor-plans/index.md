---
title: "SkyPlanDL: a Skydive-style voice app for floor plans"
seoTitle: "SkyPlanDL: Skydive-style voice app for floor plans"
description: "An open-source desktop app inspired by OpenAI's Skydive: talk, and AI draws a floor plan as you speak. How it works, what it costs and how to install it."
linkTitle: SkyPlanDL, a voice app for floor plans
date: 2026-12-23T14:30:00+05:00
topic: Tool
plate: plate.png
teaser: "Talk, and the floor plan changes while you are still speaking. A free, open-source app for macOS, Windows and Linux, and how to install it."
sidebar:
  hide: true
images: ["/og/blog/skyplandl-voice-floor-plans.png"]
imageAlt: "The SkyPlanDL app: on the left, what was said and what was done; on the right, the plan of a small house with a living room, kitchen, hall, bedroom and bathroom"
---

{{< review-style >}}

"A living room, five and a half metres by four, with a big window…" By the time you get to the sofa, the room is on the screen. That is [SkyPlanDL](https://github.com/plandl/skyplandl) (say "Sky Plandel"), a small desktop app that draws a floor plan while you talk. You can change the plan, see it in 3D and walk through it, all by voice.

OpenAI's [Skydive](https://openai.com/index/meet-skydive/), out since 14 December, made this way of working popular: you talk, and the computer starts before you have finished. SkyPlanDL takes that idea to one job, designing a home. It is inspired by Skydive, but it is a separate project, not made, endorsed or supported by OpenAI.

{{< post-video src="demo.mp4" poster="demo.webp" width="1280" height="840" alt="A house is described and appears room by room; the kitchen is made bigger, the sofa moves to another wall, then the house is seen in 3D and walked through" >}}The app's built-in demo, 80 seconds, no sound. The words and the AI's answers are scripted; the app handles them as it would a real conversation. You can play it yourself without a key or a microphone.{{< /post-video >}}

<div class="review-stats">
  <div class="review-stat"><b>10 MB</b><span>the installed app on a Mac</span></div>
  <div class="review-stat"><b>MIT</b><span>licence, with all of the source on GitHub</span></div>
  <div class="review-stat"><b>~$5</b><span>an hour of steady talking, paid to OpenRouter with your own key</span></div>
  <div class="review-stat"><b>$0</b><span>for the app and its demo</span></div>
</div>

[Skip to the installation](#install-skyplandl) if you would rather try it than read about it.

## How it differs from Skydive

Skydive operates your whole computer. It watches the screen, and it clicks and types in your apps. The many open-source projects that followed it, such as [Freefall](https://github.com/walidboulanouar/freefall) and [Opensky](https://github.com/saadkamal/opensky), do the same.

SkyPlanDL does not operate your computer. It never sees your screen or touches another app, and it clicks nothing. The AI gets your words and the plan, and writes changes to the plan. So it is no replacement for Skydive, and it needs far less trust: all it asks for is the microphone, and a place in the system's keychain for your key.

## Why the plan can change while you talk

An AI that had to draw the whole house again for every request could not keep up with speech. SkyPlanDL keeps each step small:

1. **Your words are written down as you say them.** Meta's Muse Realtime Voice does this, and it is also the voice that answers.
2. **The builder gets the new words at once.** This is OpenAI's GPT-6.1 Terra. It doesn't wait for the end of the sentence.
3. **It sends back a small patch.** The house is a [PlanDL](../../docs/) plan, which is JSON, so a change is a [JSON Merge Patch](../../docs/changes/) that holds only what changes.
4. **PlanDL checks the patch, then it is drawn.** A plan with errors never replaces the one on your screen.

Here is one step of the demo. You say "move the sofa to the other wall", and the patch is:

```json
{"plan:House":{"room:Living":{
  "sofa":{"wall":"right","offset":200},
  "tv_stand":{"wall":"left","offset":1100}
}}}
```

The plan is valid, but the sofa now blocks the way to the kitchen. PlanDL's checker sees that, and says what to do about it:

```text
The sofa in Living stands in front of the opening between Kitchen and Living.
Keep 800 mm free there to walk through. Move it: "padding":800 or "offset":1100.
```

That goes back to the builder, and a second patch slides the sofa clear and lines the TV up with it:

```json
{"plan:House":{"room:Living":{
  "sofa":{"offset":1500},
  "tv_stand":{"offset":1800}
}}}
```

**The voice reports only what was done.** The app gives it facts to say once a change is in the plan. It never answers on its own, so it can't tell you about a change that wasn't made.

### You can drag a wall at the same time

You don't have to describe everything. Walls, doors, windows, furniture, trees and the fence can all be dragged, even while the AI is working. Both changes are kept.

In one of our tests, the wall between the living room and the kitchen is dragged 300 mm to the right while a patch makes the kitchen wider. The patch was written before the drag, so it still has the wall in its old place. The kitchen gets wider, and the wall stays where the hand put it. Where the two disagree, your hand wins and the AI is told.

<figure><img src="dragged-wall.webp" width="1280" height="840" loading="lazy" alt="The SkyPlanDL window after things were dragged by hand: a list of what was moved on the left, and on the right a plot with a tree and a small house, the wall between its living room and kitchen selected"><figcaption>From the app's automated test. The selected wall is named above the text box, so “move this a bit left” means that wall.</figcaption></figure>

## Install SkyPlanDL

There is no download to double-click yet. One line fetches the source from GitHub, builds the app on your computer and installs it. Allow 5 to 10 minutes.

### 1. Check what you need

- **macOS** 14.5 or newer, with Apple's command line tools: `xcode-select --install`
- **Windows** 10 or 11, with Microsoft's C++ build tools (several GB)
- **Linux**, with a C compiler, WebKitGTK and a few other packages

If something is missing, the installer stops and shows the command that adds it. If you don't have Node.js and Rust, it fetches them into a temporary folder and deletes them at the end. It never asks for an administrator's password.

### 2. Run one line

**macOS**, in Terminal, or **Linux**, in a terminal:

```sh
curl -fsSL https://raw.githubusercontent.com/plandl/skyplandl/main/install.sh | bash
```

**Windows**, in PowerShell:

```powershell
irm https://raw.githubusercontent.com/plandl/skyplandl/main/install.ps1 | iex
```

These lines run a script from the internet, so you may want to read it first: [install.sh](https://github.com/plandl/skyplandl/blob/main/install.sh), [install.ps1](https://github.com/plandl/skyplandl/blob/main/install.ps1).

### 3. Watch the demo

Open SkyPlanDL and press **Watch a demo**. It costs nothing and sends nothing.

### 4. Add a key and talk

To talk or type to the AI you need an [OpenRouter](https://openrouter.ai) API key. On openrouter.ai, **give the key a spending limit** and keep at least $1 of credit: $0.50 is held while a voice session is open. Then press **Talk**, and the app asks for the key.

Start with something like:

- "I'd like a small house with a living room, five by four."
- "Put a kitchen to the right of it."
- "Make the kitchen bigger."
- "Show me in 3D." "Go to the kitchen." "Undo."

### Update or remove it

Close the app and run the same line again to update it. To remove it, first take your key out (**Settings…** in the menu, then **Remove the key**), then delete the app: from Applications on a Mac, from `%LOCALAPPDATA%\Programs\SkyPlanDL` and the Start menu on Windows, or `~/.local/bin/skyplandl` and its entry in your applications on Linux.

## What is sent, and to whom

Everything the AI needs goes through your OpenRouter account, and nowhere else. The app has no server, no account and no analytics.

| What | When | Who gets it |
| --- | --- | --- |
| Sound from the microphone | From pressing Talk until you mute it or it disconnects | Meta's Muse |
| Your words, the plan and what the app is showing | After each phrase | OpenAI's GPT-6.1 Terra |
| Short facts about what was done | When you stop speaking | Muse, to say aloud |

Your key is kept in the system's keychain. The plan stays on your computer, in an open `.plandl.json` file you can also open in the [playground](../../#try-plandl).

## What doesn't work well yet

This is an early version. Before you spend money on it, you should know:

- **It has been tested with recorded speech, not with people at a microphone.** In the last two trials with the real models, 21 of 22 spoken requests were carried out, and short changes mostly began to show within about two seconds of the end of the sentence. The app has been rebuilt since, around the same engine and voice, and those trials have not been repeated on the new version.
- **Talking is untried on Windows and Linux.** The installer and the demo are tested automatically on both.
- **Words said over the voice can be lost.** The echo canceller can take out the first word or two. The one request that failed was "Move the sofa", said while the voice was speaking. Let it finish, or pause a moment.
- **The cost adds up.** The voice is $0.02 a minute while connected, and each sentence costs about a cent. The app shows the running total, and the voice disconnects after two and a half minutes of silence.
- **A checked plan is not an approved one.** PlanDL's [checks](../../docs/checks/) catch blocked doors and rooms with no way in. They are not a building code.

If you try it with a real microphone, please [tell us how it went](https://github.com/plandl/skyplandl/issues), above all if it went badly.

## Questions

### Is SkyPlanDL an open-source alternative to Skydive?

Only for floor plans. To have an AI operate your other apps, you need Skydive itself or one of the projects that copy it.

### Is it free?

The app is free and open source, under the MIT License. The AI models are not: you pay OpenRouter for what you use, about $5 for an hour of steady talking. The demo is free.

### Does it need a ChatGPT plan?

No. It uses an OpenRouter key and no ChatGPT account.

### Can I type instead of talking?

Yes, in the box beside the microphone. Typing needs the key too, but not the voice, so you pay only for the changes.

### What if I don't want to install anything?

Draw a plan in the free editor at [plandl.com](https://plandl.com), or [ask ChatGPT or Claude for one](../../docs/chatgpt-claude-floor-plans/) and check it with PlanDL.
