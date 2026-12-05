<p align="center">
  <img src="docs/assets/marketing/voron-section.webp" alt="Bezier with a Voron 3D printer assembly open, cut through by a section view" width="880">
</p>

<h1 align="center">Bezier</h1>

<p align="center">
  Parametric CAD that runs on your own machine.<br>
  A desktop app for macOS, Linux and Windows; a shared model opens in the browser to look at and comment on.
</p>

<p align="center">
  <a href="https://bezier-cad.xyz">Website</a> ·
  <a href="https://bezier-cad.xyz/download/">Download</a> ·
  <a href="docs/README.md">Docs</a> ·
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

<p align="center">
  <a href="https://github.com/ProfessorEngineergit/bezier/actions/workflows/ci.yml"><img src="https://github.com/ProfessorEngineergit/bezier/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0--or--later-blue" alt="License: GPL-3.0-or-later"></a>
</p>

### New in 1.6

<p align="center">
  <img src="docs/assets/marketing/new-in-1-6-measure.webp" alt="Measure reads what you click: the Measure panel showing the area of a flat face" width="880">
</p>
<p align="center">
  <img src="docs/assets/marketing/new-in-1-6-parts.webp" alt="See the screw before you add it: the parts library drawing an M8 × 40 socket head screw on its length rule" width="880">
</p>

Everything that changed is in the [release notes](docs/releases/1.6.0.md).

---

Hi, and welcome! Bezier is a CAD program for designing real parts: brackets, enclosures,
printer upgrades, whatever you are building. You sketch a shape, pull it into 3D, round off the
edges, and when you later change a dimension, everything after it follows along. Your model is a
history of steps, so going back and changing your mind is never a problem.

Bezier runs on your own computer. There is no account to create and nothing gets uploaded: your
projects stay with you, and the app keeps working without an internet connection. Only when you
share a project does it leave your machine, encrypted on your devices before it goes.

Bezier is at **1.5**. It is useful for real work, and it will still surprise you now and then. If
it does, I'd love to hear about it.

## Download

Get it for macOS, Linux or Windows from [the download page](https://bezier-cad.xyz/download/), or
take the files straight from [the releases here](https://github.com/ProfessorEngineergit/Bezier/releases/latest).
The apps are not signed yet, so your system may ask you to confirm before it opens them.

**Using 1.5.1 or older?** Downloads and updates used to come from a second repository and now come
from this one. Those versions still look for updates in the old place, so they will not find a new
version by themselves. Download it once and install it over the old one; your projects stay where
they are, and from then on updates arrive as before.

## What you can do with it

You can **model** with sketches, extrudes, revolves, lofts, sweeps, fillets, chamfers, shells,
holes and patterns, all kept in a history you can edit at any point. When the part is done, you
can turn it into a **technical drawing** with views, dimensions and a title block and save it as
PDF or DXF, or make it look good in **Visualize** with real materials and studio light, down to a
different material on every face. If you want to know whether it will hold, there is a
**simulation** of static stress.

Bezier opens and saves **STEP, IGES, STL, OBJ, 3MF, DXF and SVG**, and it handles big assemblies
too: the Voron pictures here are a complete Voron 2.4 3D printer. **Convert files** turns any of
STEP, IGES, STL, OBJ, PLY, 3MF and glTF into another, and brings a mesh into a project as a solid.

You can **work on a model together**: Share makes a link, and whoever opens it is in the project
with you, live. Comments sit on the part they are about. Everything is end-to-end encrypted; the
shared server only passes it on, and you can run your own (`apps/sync-server/`).

<table>
  <tr>
    <td width="50%"><img src="docs/assets/marketing/share-a-project.webp" alt="Johann shares the pen holder: the Share dialog with a link to edit"></td>
    <td width="50%"><img src="docs/assets/marketing/comments-on-the-part.webp" alt="Lena's comment on the pen holder's wall, with Johann's answer below it"></td>
  </tr>
</table>

New to CAD? There are **lessons inside the app** that you can follow step by step, and you can
record your own. Coming from another program? Pick its **keymap** and your hands already know
where everything is; every key can be changed.

<table>
  <tr>
    <td width="50%"><img src="docs/assets/marketing/voron-assembly.webp" alt="The whole Voron assembly with its parts listed in the sidebar"></td>
    <td width="50%"><img src="docs/assets/marketing/toolhead.webp" alt="Close-up of the toolhead: mounts, belt path, bearings"></td>
  </tr>
  <tr>
    <td><img src="docs/assets/marketing/drive-gear.webp" alt="A drive gear, belt and bearing up close"></td>
    <td><img src="docs/assets/marketing/mechanism.webp" alt="The extruder mechanism from a diagonal angle"></td>
  </tr>
</table>

## How well it runs on your system

To be honest with you up front: **macOS** runs really well. It is where Bezier is built and used
every day. **Linux** runs well too. **Windows** is the weakest of the three right now. I don't
have a Windows laptop, so most of the Windows testing happens in a virtual machine on my home
lab, which doesn't have much RAM to spare :)

Because of that, I built in a lot of extra checks on Windows. When something looks off, the app
would rather stop and tell you than carry on with a model it isn't sure about. So in the first
days you might run into a few more error messages on Windows than elsewhere. If that happens,
please [open an issue](https://github.com/ProfessorEngineergit/bezier/issues/new/choose). Every
report helps a lot, and it is how Windows will catch up.

There is more detail on what is tested where in [`docs/platforms.md`](docs/platforms.md).

## Helping out

Bezier is open source, and every contribution is welcome, big or small: a bug report, an idea, a
fix, a lesson, a plugin, or just a typo you spotted. You don't need to be a CAD expert or a
seasoned programmer to help.

If you use Windows, you can help more than most, simply by using Bezier and telling me what
breaks. And if you know your way around Windows internals or WebView2, I would be especially
happy to hear from you.

[`CONTRIBUTING.md`](CONTRIBUTING.md) walks you through getting started, and
[`docs/`](docs/README.md) explains how the pieces fit together. If you found a security problem,
please go through [`SECURITY.md`](SECURITY.md) instead of opening a public issue.

### Running it from source

You need Node 22 or newer and pnpm 9 or newer:

```bash
pnpm install
pnpm dev        # the app at http://localhost:5173
pnpm check      # lint, types and unit tests
pnpm e2e        # the app in a real browser
```

The desktop app also needs Rust; start it with `pnpm --filter @bezier/desktop dev`. On Linux a
few system packages are needed as well, listed in [`apps/desktop/README.md`](apps/desktop/README.md).

## How it is built

Bezier is written in TypeScript, as a pnpm monorepo. It stands on the shoulders of some great
open-source projects: the [Open CASCADE](https://dev.opencascade.org/) geometry kernel (compiled
to WebAssembly), the [planegcs](https://github.com/Salusoft89/planegcs) constraint solver and
[Three.js](https://threejs.org/) for drawing. The desktop app uses [Tauri](https://tauri.app/).
On top of those, Bezier adds the feature history, the interface and everything that ties them
together.

The trickiest part is keeping references stable. When you change an early step, a fillet you
added later still has to find its edge, even though the kernel renumbers everything on every
rebuild. [`packages/core`](packages/core/README.md) explains how that works, and
[`docs/architecture.md`](docs/architecture.md) gives you the whole picture.

## License

Bezier is free software under the [GNU General Public License v3 or later](LICENSE): you can use
it for anything, change it and share it. The servers (`apps/sync-server/` and the community
servers) are under the AGPL v3 or later, and the plugin SDK is MIT, so your plugins can use any
license you like. The name and logo are not part of the license; see
[`docs/legal/trademarks.md`](docs/legal/trademarks.md).

[`docs/legal/licensing.md`](docs/legal/licensing.md) explains all of this in plain language, and
[`docs/legal/third-party-licenses.md`](docs/legal/third-party-licenses.md) lists the projects
Bezier builds on. Thank you to all of them.

https://github.com/user-attachments/assets/6180a1cb-544f-4922-866b-5cb060a7056a

