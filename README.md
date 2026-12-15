# TOP Studio · Workshop Planner v1.0.0

This repository contains the first stable version of Workshop Planner. The next generation will be developed in a separate repository.

[Open the live demo](https://workshop-planner.webflow.io/) · [Download the offline planner](https://github.com/alexeybabich/workshop-planner/raw/refs/heads/main/Workshop.html) · [Open in GitHub Codespaces](https://codespaces.new/alexeybabich/workshop-planner?quickstart=1)

Workshop Planner is a browser-based 2D and 3D layout tool for a print and signage studio. It helps the team decide where to place printers, worktables and desks before moving equipment into the building.

The demo models an **11,600 × 6,500 mm** space with a **2,600 mm** ceiling. A partition separates reception from the workshop. Both views use the same room dimensions and equipment positions, so a change on the floor plan carries over to the 3D view.

The initial 3D view shows 11 items, including a computer workstation, a cutting plotter, two shelving units and a partition beside the desk. The online and offline editions open with the same camera angle and partition height.

## Try it in a minute

1. Switch to **Top view**, select the assembly table, drag it to a new position and rotate it by 90°.
2. Switch to **3D view**. Drag to orbit the room and select a machine to inspect its dimensions. Toggle the partition to see how the two zones connect.
3. With the machine selected in **3D view**, click **Edit equipment**. The planner switches to **Top view** and opens the selected machine’s settings. Change a dimension in millimeters and click **Apply**.
4. Choose **Save JSON**. Open the [live demo](https://workshop-planner.webflow.io/) in a second tab, choose **Load JSON** and confirm with **Load plan** to restore your layout and camera angle.

The interface starts in English. Switching to Kazakh or Russian preserves the layout, camera and custom equipment names.

## Plan a room

### Room and openings

In **Settings**, enter the room length, width, ceiling height and reception depth. All dimensions and offsets use whole millimeters, with a step of 1 mm.

For each opening, measure the left gap from the left wall to the start of the opening as you face the workshop from the street entrance. Enter the width and height, then choose **Apply dimensions**.

The street entrance and the second partition opening both start 2,470 mm from the left wall and are 1,885 mm wide in the demo.

- **Match entrance** copies the street entrance width and left gap to the second opening.
- **Center** aligns the centerlines and keeps the second opening’s width if it is greater than zero.
- Set the second opening’s width to **0 mm** to remove it.

### Equipment

The **Equipment** list shows the items in your current project. **Add equipment** opens the full template catalog, even after you load a saved layout. Both **Add equipment** and **Edit equipment** automatically switch from **3D view** to **Top view**.

- **Add a machine.** Choose **Add equipment** and pick a template such as a second **Cutting plotter**. Use **Custom item** for equipment outside the catalog. Check the zone, name and overall dimensions in millimeters, then choose **Add to plan**. Desks and office chairs default to reception.
- **Edit a machine.** Select it in the room or in the list, then choose **Edit equipment** to open its settings. If nothing is selected in 3D, **Edit equipment** opens the floor plan so you can choose an item.

Drag items between zones or place them from the equipment list. **Duplicate** creates an independent copy. **Remove from plan** keeps the item in the list for later use. **Delete** removes it from the project.

Automatic placement checks equipment footprints and space in front of openings. Template dimensions are estimates. Verify actual dimensions, walking routes, door swings and service clearances on site before installation.

## Save and exchange layouts

The web and offline editions use the same project files. Imported files stay in the browser. You can keep several layout options as separate JSON files.

- **Save JSON** applies valid pending room settings before downloading. Correct any highlighted fields and save again if validation fails.
- **Load JSON** shows the file name, room dimensions and item count before replacing the current layout. Save any changes you want to keep first. Canceling or choosing an invalid file leaves the current layout intact. Loading a project preserves the interface language.

**Save JSON** writes equipment labels and default copy names in the current interface language. For example, a desk appears as `Computer desk` in an English export. Reopen it in another language and the planner translates the template name again. Names you type stay exactly as entered.

Version 1 files use `format: "top-studio-room"`, `version: 1` and `unit: "mm"`. The optional `language` field identifies the language of exported labels (`en`, `kk` or `ru`). Older files use the original Russian template labels. Importing a file leaves the active language unchanged.

| Field | What it stores |
| --- | --- |
| `room` | Room dimensions, reception depth and openings |
| `equipment` | Item IDs, stable template keys, localized labels and dimensions. A `customLabel` flag protects user-defined names. |
| `placements` | Zone, position, rotation and visibility for each item |
| `view` | View mode, camera angle, tilt, zoom and partition display |

In each placement, `x` is the offset from the left wall in millimeters. The unitless `position` value runs from 0 to 1 across the remaining depth of the zone after subtracting the item’s footprint. This keeps the item in the same relative position when the room changes size. Each `turns` step represents 90°.

[Demo layout](dist/layout.json) · [Archived layouts](layouts/) · [Layout history](https://github.com/alexeybabich/workshop-planner/commits/main/dist/layout.json)

The importer also accepts older layout files without a unit marker and converts their dimensions to millimeters. To inspect a past revision, open its commit in the layout history and browse the files at that revision. Download `Workshop.html` if that revision includes it.

## How it works

The planner uses JavaScript and the HTML Canvas API for both views. Astro serves the application on Webflow Cloud. The offline build embeds the same rendering code, translations and demo layout in a single HTML file.

| Source | Responsibility |
| --- | --- |
| [dist/model.js](dist/model.js) | Geometry, placement checks, project validation and legacy file conversion |
| [dist/room.js](dist/room.js) | Canvas rendering, interaction, camera controls and JSON import/export |
| [dist/i18n.js](dist/i18n.js) | English, Kazakh and Russian interface text |
| [src/pages/index.astro](src/pages/index.astro) | Web entry point and update detection |
| [build-viewer.mjs](build-viewer.mjs) | Standalone HTML build |

## Development

Use Node.js 22.12 or later and npm. Run these commands from the repository root.

```sh
npm ci
npm test
npm run dev
```

To build and preview the web app locally, run `npm run build` followed by `npm run preview`. The shared source lives in `dist/`. Astro writes generated files to `.web-build/`. Keep `dist/` under version control.

### Offline and Codespaces previews

Download **Workshop.html** and open it in a browser. It works offline and includes all three languages. After changing shared source files, run `node build-viewer.mjs` and commit the regenerated HTML alongside the source. Previously downloaded copies remain unchanged.

GitHub Codespaces starts a static preview on port **8186** labeled **Workshop Planner**. Open the forwarded port from the **Ports** tab.

### Editing the shared demo

**Use this mode only when you intend to update the shared layout.** With Git and Node.js installed, run `node server.mjs` and open [the local editor](http://127.0.0.1:8186/).

On startup the server fetches `main` when an origin remote is configured. Changes to the original project update `dist/layout.json`, rebuild `Workshop.html` and create a Git commit. The server attempts to push to `origin/main` using local Git credentials. Check the status message to verify the push.

Importing a JSON file disables Git autosave until the page reloads. Use **Save JSON** to keep private variations.

### Webflow Cloud

Webflow Cloud builds the repository root on each push to `main` and serves the standalone app at `/`. The public app starts with [the shared demo layout](dist/layout.json). Visitors can work locally without a GitHub account or a storage backend.

An active tab checks `version.json` once a minute. After a deployment, an untouched tab reloads automatically. If you have interacted with the planner, a link opens the new version in a separate tab. Use **Save JSON** and **Load JSON** to carry your work over.
