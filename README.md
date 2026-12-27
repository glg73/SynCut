# SynCut

[Official website](https://gianluigiantonelli.eu/syncut.html) · [Downloads](https://gianluigiantonelli.eu/downloads.html) · [Support the project](https://gianluigiantonelli.eu/buymeacappuccino.html)

SynCut is an Adobe Premiere Pro panel that copies edit points from one or more video source tracks to a single destination track.

It combines the start and end points of clips on the selected source tracks, then cuts the destination clip at those positions. Coincident points are processed once.

## What it does

- Select one or more source video tracks.
- Select one destination video track.
- Read the start and end point of every source clip.
- Merge coincident edit points.
- Razor the destination track at the resulting positions.

SynCut does not move, replace or delete media. Source tracks are never modified.

## Requirements

- Adobe Premiere Pro with CEP extension support.
- An active sequence containing at least two video tracks.
- An unlocked, non-empty destination track.

## Platform compatibility

Currently tested on macOS only. Compatibility with Windows has not been verified.

Community testing, feedback and contributions are welcome.

## Install for development

Copy this repository into the Adobe CEP extensions folder, naming the installed folder `it.syncuts`.

| Platform | Extensions folder |
| --- | --- |
| macOS | `/Library/Application Support/Adobe/CEP/extensions/it.syncuts` |
| Windows | `C:\Program Files (x86)\Common Files\Adobe\CEP\extensions\it.syncuts` |

For unsigned development builds, enable CEP debug mode for the CSXS version used by your Premiere installation. Restart Premiere Pro, then open **Window → Extensions → Syncuts**.

## Use

1. Open an active sequence.
2. Choose the first source track.
3. Use **+ SOURCE** to add every additional source track required.
4. Choose the destination track.
5. Press **SYNC**.

Duplicate source selections are ignored while processing. A source cannot also be the destination.

## Project structure

```text
SynCut/
├── CSXS/manifest.xml       CEP extension manifest
├── assets/                 Font, logo and interface artwork
├── CSInterface.js          Adobe CEP bridge
├── Syncuts.jsx             Premiere ExtendScript logic
└── index.html              Panel interface
```

## License

SynCut source code is licensed under the GNU Affero General Public License v3.0 or later. See [LICENSE](LICENSE).

Manrope is distributed under the SIL Open Font License 1.1; its license is included in `assets/LICENSE-Manrope-OFL.txt`.

`CSInterface.js` is an Adobe Systems file and remains subject to its included Adobe notice.

Copyright © 2026 Gianluigi Antonelli.
