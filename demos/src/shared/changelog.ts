export type ChangelogScope = 'elements' | 'pck' | 'pck-diff' | 'maps' | 'shared';

export interface ChangelogEntry {
  /** Stable slug, unique forever. Used as the seen-marker (resilient to same-date entries). */
  id: string;
  /** ISO date 'YYYY-MM-DD'. Sort key. */
  date: string;
  scope: ChangelogScope;
  title: string;
  /** Optional one-sentence body. */
  body?: string;
}

export type DemoScope = Exclude<ChangelogScope, 'shared'>;

type LastSeen = Partial<Record<ChangelogScope, string>>;

export const LAST_SEEN_KEY = 'demos:changelogLastSeen';

/**
 * Hand-edited list of changelog entries. Newest first by convention; render-time sort handles
 * out-of-order edits. Add a new entry by prepending an object literal.
 */
export const CHANGELOG: ChangelogEntry[] = [
  {
    id: '2027-01-02-maps-buildings-by-hand',
    date: '2027-01-02',
    scope: 'maps',
    title: 'Drag, turn, raise and delete buildings',
    body: 'Click a building while editing a map.',
  },
  {
    id: '2027-01-02-maps-agent-buildings',
    date: '2027-01-02',
    scope: 'maps',
    title: 'Let an AI agent add, move and delete buildings',
    body: 'Download then gives one patch for the files of the map and litmodels.pck.',
  },
  {
    id: '2027-01-02-map-model-animation',
    date: '2027-01-02',
    scope: 'maps',
    title: 'Choose the animation of a model',
    body: 'Select a model while editing a map. New models no longer freeze in a jump if they can stand.',
  },
  {
    id: '2027-01-02-convert-model',
    date: '2027-01-02',
    scope: 'pck',
    title: 'Convert models for older clients',
    body: 'A copied model is pasted in versions found in the open packages, and Convert model shows any model in older ones.',
  },
  {
    id: '2027-01-01-maps-agent-edit',
    date: '2027-01-01',
    scope: 'maps',
    title: 'Let an AI agent add and move models',
    body: 'Allow it in the Agent popover: its changes are steps of the edit history, and only you can download the map.',
  },
  {
    id: '2027-01-01-map-edit',
    date: '2027-01-01',
    scope: 'maps',
    title: 'Add, move and delete animated models',
    body: 'Click Edit on an open map; the changed .ecwld is downloaded, and the steps are kept in the browser.',
  },
  {
    id: '2027-01-01-pck-agent-edit',
    date: '2027-01-01',
    scope: 'pck',
    title: 'Let an AI agent change files',
    body: 'Allow it in the Agent popover: its changes are steps of the edit history, and only you can save them.',
  },
  {
    id: '2027-01-01-copy-model',
    date: '2027-01-01',
    scope: 'pck',
    title: 'Copy models to another client',
    body: 'A model is pasted with its skins, textures, animations and effects, also in another tab.',
  },
  {
    id: '2027-01-01-escape-popover',
    date: '2027-01-01',
    scope: 'shared',
    title: 'Escape closes only the open popover',
    body: 'It also cleared the filter of files or the selected building.',
  },
  {
    id: '2027-01-01-maps-agent',
    date: '2027-01-01',
    scope: 'maps',
    title: 'Let an AI agent use the maps',
    body: 'The Agent button lets it open maps, find and measure buildings, move the camera and take screenshots.',
  },
  {
    id: '2027-01-01-pck-save',
    date: '2027-01-01',
    scope: 'pck',
    title: 'Save edited packages',
    body: 'Chrome and Edge write .pck and .pkx files with your changes to a new folder or in place of the open ones.',
  },
  {
    id: '2027-01-01-diff-pending',
    date: '2027-01-01',
    scope: 'pck-diff',
    title: 'Comparison of packages finishes again',
    body: 'Files in both packages stayed pending until opened.',
  },
  {
    id: '2027-01-01-diff-download-patch',
    date: '2027-01-01',
    scope: 'pck-diff',
    title: 'Download the differences as a .diff',
    body: 'In either direction; apply it in the PCK viewer or with git.',
  },
  {
    id: '2027-01-01-pck-apply-diff',
    date: '2027-01-01',
    scope: 'pck',
    title: 'Apply a .diff to open packages',
    body: 'While editing, see what a patch changes and choose what to do with files that differ from the expected ones.',
  },
  {
    id: '2027-01-01-reload-after-update',
    date: '2027-01-01',
    scope: 'shared',
    title: 'No blank page after an update of the site',
    body: 'A tab opened before the update offers to reload the page when it cannot show a file.',
  },
  {
    id: '2027-01-01-pck-edit',
    date: '2027-01-01',
    scope: 'pck',
    title: 'Edit package files and download a patch',
    body: 'Replace, add and delete files, undo any step and get a .diff that git applies; the archives stay as they are.',
  },
  {
    id: '2027-01-01-tree-reveal',
    date: '2027-01-01',
    scope: 'pck',
    title: 'The file tree opens at the current file again',
    body: 'Following a link, the history or an agent to a file in a nested folder expands all its folders.',
  },
  {
    id: '2027-01-01-pck-newer-ecm-skins',
    date: '2027-01-01',
    scope: 'pck',
    title: 'Additional skins of newer ECM models',
    body: 'They were not drawn for files of version 25 and later.',
  },
  {
    id: '2027-01-01-pck-model-download-rest',
    date: '2027-01-01',
    scope: 'pck',
    title: 'Models inside effects in model downloads',
    body: 'Also files of physics, every variant of random effects and sounds, and child models of newer ECM files.',
  },
  {
    id: '2027-01-01-keys-popover',
    date: '2027-01-01',
    scope: 'shared',
    title: 'Encryption keys in a popover',
    body: 'The page no longer shifts when you show or hide them.',
  },
  {
    id: '2027-01-01-pck-agent',
    date: '2027-01-01',
    scope: 'pck',
    title: 'Connect an AI agent to the PCK viewer',
    body: 'Click Agent and give yours the link: it can find and open files, download them or whole models, and take screenshots.',
  },
  {
    id: '2027-01-01-pck-model-download-effects',
    date: '2027-01-01',
    scope: 'pck',
    title: 'Download models with their effects and sounds',
    body: 'Files that are not in the open archives are listed with the files that refer to them.',
  },
  {
    id: '2027-01-01-pck-sound-links',
    date: '2027-01-01',
    scope: 'pck',
    title: 'Links to sounds open files of sfx.pck',
  },
  {
    id: '2026-12-31-maps-composite-fog',
    date: '2026-12-31',
    scope: 'maps',
    title: 'Fog of newer clients on maps',
    body: 'Where a map has it, fog changes its color and density as you look up or down, as in the game.',
  },
  {
    id: '2026-12-31-maps-new-clients',
    date: '2026-12-31',
    scope: 'maps',
    title: 'Maps of newer game clients',
    body: 'They open now, with the colors of buildings, sizes of animated models and shadows of the game.',
  },
  {
    id: '2026-12-31-maps-night',
    date: '2026-12-31',
    scope: 'maps',
    title: 'Switch maps between day and night',
    body: 'Light, fog, sky and effects change gradually, as in the game.',
  },
  {
    id: '2026-12-31-maps-zones',
    date: '2026-12-31',
    scope: 'maps',
    title: 'Light, fog and sky of the game on maps',
    body: 'Each part of a map has its own near the ground; from high above, the map is still on paper.',
  },
  {
    id: '2026-12-30-maps-leaf-wind',
    date: '2026-12-30',
    scope: 'maps',
    title: 'Leaves of trees move in the wind',
    body: 'Each kind of tree on maps rocks its leaves as far and as fast as in the game.',
  },
  {
    id: '2026-12-30-maps-grass-wind',
    date: '2026-12-30',
    scope: 'maps',
    title: 'Grass sways in the wind',
    body: 'Gusts run over the grass and flowers of maps as in the game.',
  },
  {
    id: '2026-12-30-maps-grass',
    date: '2026-12-30',
    scope: 'maps',
    title: 'Grass and flowers on maps',
    body: 'They grow around the camera where the game plants them, with the light of the ground below.',
  },
  {
    id: '2026-12-30-maps-models',
    date: '2026-12-30',
    scope: 'maps',
    title: 'Animated models on maps',
    body: 'Windmills turn, sails flutter and fish swim where the map places them.',
  },
  {
    id: '2026-12-30-pck-hover-effects',
    date: '2026-12-30',
    scope: 'pck',
    title: 'Effects no longer pile up in ECM hover previews',
    body: 'An effect that outlasts the looping animation plays once at a time, as in the game, instead of getting brighter with every loop.',
  },
  {
    id: '2026-12-30-maps-effects',
    date: '2026-12-30',
    scope: 'maps',
    title: 'Fires, smoke and waterfalls on maps',
    body: 'Effects play where the map places them; those that the game shows only at night are left out.',
  },
  {
    id: '2026-12-30-maps-fast-open',
    date: '2026-12-30',
    scope: 'maps',
    title: 'Maps open before all of their terrain is loaded',
    body: 'Terrain around the camera and textures in view load first; guests get ready pictures of shared maps for the atlas and the plan.',
  },
  {
    id: '2026-12-30-maps-water-trees',
    date: '2026-12-30',
    scope: 'maps',
    title: 'Water and trees on maps',
    body: 'Trees are grown from the same SpeedTree files as in the game.',
  },
  {
    id: '2026-12-30-maps-viewer',
    date: '2026-12-30',
    scope: 'maps',
    title: 'Map viewer',
    body: 'Pick the element folder of a client to fly over its maps with their terrain and buildings.',
  },
  {
    id: '2026-12-23-pck-new-client-files',
    date: '2026-12-23',
    scope: 'pck',
    title: 'Models and effects of the newest clients',
    body: 'Models saved by the newest clients open, effects of models have the opacity set for them, elements that follow others move along with them, textures of new weapons and wings ripple, 2D grid decals (type 211) are drawn, and lights of effects light the models.',
  },
  {
    id: '2026-12-23-pck-bone-scale',
    date: '2026-12-23',
    scope: 'pck',
    title: 'Models with scaled bones',
    body: 'ECM models that scale their bones no longer fall apart when animated, and their effects sit where they do in the game.',
  },
  {
    id: '2026-12-23-pck-share-guest-names',
    date: '2026-12-23',
    scope: 'pck',
    title: 'Guest names and traffic in shared sessions',
    body: 'Add &name=... to a share link to join under a name, and the host sees who is connected and how much each guest has loaded.',
  },
  {
    id: '2026-12-23-pck-share-button-summary',
    date: '2026-12-23',
    scope: 'pck',
    title: 'Request count and last request time on the Share button',
    body: 'While you share, the button shows how many requests guests made and how long ago the last one was, and the browser tab title shows the guests and the last request.',
  },
  {
    id: '2026-12-23-pck-gfx-motion',
    date: '2026-12-23',
    scope: 'pck',
    title: 'Models, rings and curve motion in GFX',
    body: 'Animated models and rings inside effects are drawn, particles start inside areas of the right size, decals distort the picture behind them, trails and emitters follow curves, one-time bursts no longer repeat, and colors are as bright as in the game.',
  },
  {
    id: '2026-12-22-pck-gfx-lightning',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Lightning, trails and nested effects in GFX',
    body: 'Lightning, trails, curve emitters and effects carried by particles are drawn, dissolving elements crumble away, flowing ones stream, and space-warp elements distort the picture behind them.',
  },
  {
    id: '2026-12-22-pck-gfx-true-size',
    date: '2026-12-22',
    scope: 'pck',
    title: 'GFX size, motion and timing as in the game',
    body: 'Particles and decals have the right size, direction, color and animated textures, and effects repeat, fade and flicker on the timing in their files.',
  },
  {
    id: '2026-12-22-pck-ecm-co-gfx',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Persistent ECM effects (CoGfx)',
    body: 'Weapon glows and other always-on GFX render on their hooks in the model viewer and hover preview, also on models without clips.',
  },
  {
    id: '2026-12-22-pck-reflect-textures-opaque',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Reflections and ground grid for models',
    body: "Skins with r_ textures shine with the game's reflection map when textures.pck is open, and models open in view above a grid.",
  },
  {
    id: '2026-12-22-pck-http-relay-share',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Relayed HTTPS sharing for PCK archives',
    body: 'Share links work behind VPNs and strict NATs and reconnect on their own, and guests see loading progress and the references panel.',
  },
  {
    id: '2026-12-22-pck-v3-short-entries',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Open V3 PCK files with 280-byte entries',
    body: 'Packages from some private-server builds failed with "Invalid decompressed entry".',
  },
  {
    id: '2026-12-21-pck-p2p-share',
    date: '2026-12-21',
    scope: 'pck',
    title: 'Share open PCK archives via P2P link',
    body: 'Send a read-only #share invite link from the header, with a confirmation warning and host activity log.',
  },
  {
    id: '2026-05-03-bon-v6-embedded-animations',
    date: '2026-05-03',
    scope: 'pck',
    title: 'Animation for ECMs with BON-embedded tracks',
    body: 'BON v<6 ships clips inside the skeleton instead of separate STCK files.',
  },
  {
    id: '2026-05-01-bon-viewer',
    date: '2026-05-01',
    scope: 'pck',
    title: 'BON viewer with bone tree and hook points',
    body: 'Click any bone or hook in the side tree to pinpoint its position in the 3D rig.',
  },
  {
    id: '2026-05-01-3d-models-in-hover-preview',
    date: '2026-05-01',
    scope: 'pck',
    title: '3D models in hover preview',
    body: 'BMD/SKI render statically, SMD/ECM animate the default clip, and ECM also fires GFX events.',
  },
  {
    id: '2026-04-29-grid-decal-3d',
    date: '2026-04-29',
    scope: 'pck',
    title: 'GRID DECAL 3D in 3D scene',
    body: 'Animated vertex grids and view-aligned variants render in the model viewer.',
  },
  {
    id: '2026-04-29-gfx-hover-preview',
    date: '2026-04-29',
    scope: 'pck',
    title: 'GFX in hover preview',
    body: 'Animates the effect inline.',
  },
  {
    id: '2026-04-29-gfx-combined-render',
    date: '2026-04-29',
    scope: 'pck',
    title: 'Combined GFX preview',
    body: 'Plays every element on one scene; sidebar mutes or solos individual parts.',
  },
  {
    id: '2026-04-29-pck-refs-ecm-events',
    date: '2026-04-29',
    scope: 'pck',
    title: 'GFX and sound events in ECM refs',
    body: 'Sourced from animation timeline events.',
  },
  {
    id: '2026-04-29-pck-refs-dedupe',
    date: '2026-04-29',
    scope: 'pck',
    title: 'Refs panel collapses duplicate references',
    body: 'Same target referenced multiple times under one kind shows once.',
  },
  {
    id: '2026-04-29-pck-bmd-hover-preview',
    date: '2026-04-29',
    scope: 'pck',
    title: 'BMD models in hover preview',
    body: 'Building renders with textures applied.',
  },
  {
    id: '2026-04-28-pck-hover-preview',
    date: '2026-04-28',
    scope: 'pck',
    title: 'Hover a referenced path to preview the file',
    body: 'Textures render inline.',
  },
  {
    id: '2026-04-28-pck-refs-panel',
    date: '2026-04-28',
    scope: 'pck',
    title: 'Cross-reference index between files',
    body: 'Enable indexing in the footer to see outgoing and incoming references for the selected file in a side panel.',
  },
  {
    id: '2026-04-27-bmd-rendering',
    date: '2026-04-27',
    scope: 'pck',
    title: 'Render BMD building models',
  },
  {
    id: '2026-04-27-changelog',
    date: '2026-04-27',
    scope: 'shared',
    title: 'In-app changelog',
    body: 'Click the sparkle in the top bar to see what changed.',
  },
  {
    id: '2026-04-26-model-viewer-persist',
    date: '2026-04-26',
    scope: 'pck',
    title: 'Model viewer remembers your view',
    body: 'Camera, animation, and view settings stick per recent file.',
  },
  {
    id: '2026-04-26-ecm-gfx-tail',
    date: '2026-04-26',
    scope: 'pck',
    title: 'ECM GFX tail playback',
    body: 'GFX from a one-shot ECM event plays out fully, even after the clip ends.',
  },
  {
    id: '2026-04-26-anim-list-polish',
    date: '2026-04-26',
    scope: 'pck',
    title: 'Animation list improvements',
    body: 'Resizable panel, filter input, log-scale 0.25–4× speed slider, drag-friendly scrubber.',
  },
  {
    id: '2026-04-26-gfx-render-toggle',
    date: '2026-04-26',
    scope: 'pck',
    title: 'Per-kind GFX render toggle',
    body: 'Show or hide GFX in the model viewer by element kind.',
  },
  {
    id: '2026-04-25-decal-runtime',
    date: '2026-04-25',
    scope: 'pck',
    title: 'Decals in GFX preview',
    body: 'Decal types 100 and 102 now show in the GFX preview.',
  },
  {
    id: '2026-04-24-jump-to-file',
    date: '2026-04-24',
    scope: 'pck',
    title: 'Click GFX/sound paths to jump to the file',
  },
  {
    id: '2026-04-24-startup-perf',
    date: '2026-04-24',
    scope: 'shared',
    title: 'Smoother startup',
    body: 'Previews load on demand, the boot bar shows progress, and the theme paints first to prevent flash.',
  },
  {
    id: '2026-04-22-pck-history',
    date: '2026-04-22',
    scope: 'pck',
    title: 'Recent PCK packages',
    body: 'One-click reopen of recent packages, with visited files remembered per session.',
  },
  {
    id: '2026-04-22-tree-folder-focus',
    date: '2026-04-22',
    scope: 'shared',
    title: 'Click a folder to focus it',
  },
  {
    id: '2026-04-22-gfx-timeline',
    date: '2026-04-22',
    scope: 'pck',
    title: 'GFX timeline improvements',
    body: 'Richer event tooltips, event clustering, render toggle, and click-to-copy paths.',
  },
  {
    id: '2026-04-21-particle-3d',
    date: '2026-04-21',
    scope: 'pck',
    title: '3D particle simulation',
    body: 'Point, cylinder, and ellipsoid emitters now simulate in 3D inside GFX previews.',
  },
  {
    id: '2026-04-20-model-formats',
    date: '2026-04-20',
    scope: 'pck',
    title: 'Built-in model previews',
    body: 'Render .smd files, ecm Model elements, and gfx Model elements with bones, animations, and BMP/PNG/JPG textures.',
  },
  {
    id: '2026-04-16-multi-package',
    date: '2026-04-16',
    scope: 'pck',
    title: 'Open multiple PCKs at once',
    body: 'Multi-package mode with a merged file tree.',
  },
  {
    id: '2026-04-15-gfx-viewer',
    date: '2026-04-15',
    scope: 'pck',
    title: 'GFX effect viewer and event timeline',
    body: 'Browse .gfx files and see GFX events plotted on the model viewer animation timeline.',
  },
  {
    id: '2026-04-14-ui-polish',
    date: '2026-04-14',
    scope: 'shared',
    title: 'UI improvements',
    body: 'Theme toggle, tree-filter input with progress, copy-path on entries, and HLSL syntax highlighting.',
  },
  {
    id: '2026-04-14-anim-list-panel',
    date: '2026-04-14',
    scope: 'pck',
    title: 'Animation clip side panel',
    body: 'Replaces the per-clip dropdown with a scrollable list you can scan and pick from.',
  },
  {
    id: '2026-04-13-stck-playback',
    date: '2026-04-13',
    scope: 'pck',
    title: 'Skeletal animation playback',
    body: 'STCK clips play on ECM models with bone scaling and per-clip selection.',
  },
  {
    id: '2026-04-15-ecm-pck-download',
    date: '2026-04-15',
    scope: 'pck',
    title: 'Download ECM models with dependencies',
    body: 'Pack an ECM and its referenced files into a single .pck for offline use.',
  },
  {
    id: '2026-04-08-ecm-preview',
    date: '2026-04-08',
    scope: 'pck',
    title: '3D model preview for ECM',
    body: 'Preview ECM characters with skeleton, meshes, and textures inside the pck viewer.',
  },
  {
    id: '2026-04-07-multipart-large',
    date: '2026-04-07',
    scope: 'shared',
    title: 'Multi-part archives, 4GB+, streaming progress',
    body: 'Open packages split across .pck + .pkx1…pkxN, with parsing progress shown per file.',
  },
  {
    id: '2026-04-06-image-decoders',
    date: '2026-04-06',
    scope: 'shared',
    title: 'Built-in DDS / TGA image preview',
    body: 'Broader format coverage and faster image preview.',
  },
  {
    id: '2026-04-06-pck-diff',
    date: '2026-04-06',
    scope: 'pck-diff',
    title: 'PCK Diff demo',
    body: 'Compare two archives side-by-side, with file tree and image diff modes.',
  },
  {
    id: '2026-04-05-pck-keys',
    date: '2026-04-05',
    scope: 'pck',
    title: 'Custom encryption keys',
    body: 'Add your own keys when the bundled set can\'t decrypt a package.',
  },
  {
    id: '2026-04-05-elements-config',
    date: '2026-04-05',
    scope: 'elements',
    title: 'Custom elements.data config',
    body: 'Use your own dialect config in place of the bundled one; parse errors show inline.',
  },
  {
    id: '2026-04-04-launch',
    date: '2026-04-04',
    scope: 'shared',
    title: 'Initial demo hub: elements and pck viewers',
    body: 'Browser-based viewers for elements.data and .pck files, with a shared landing page.',
  },
];

export function readLastSeen(): LastSeen {
  try {
    const raw = localStorage.getItem(LAST_SEEN_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

function writeLastSeen(value: LastSeen): void {
  try {
    localStorage.setItem(LAST_SEEN_KEY, JSON.stringify(value));
  } catch {
    // localStorage may be unavailable (private mode, quota); silently ignore.
  }
}

function sortDesc<T extends { date: string }>(arr: T[]): T[] {
  return [...arr].sort((a, b) => b.date.localeCompare(a.date));
}

function latestIdFor(scope: ChangelogScope, entries: ChangelogEntry[]): string | undefined {
  const inScope = sortDesc(entries.filter(e => e.scope === scope));
  return inScope[0]?.id;
}

export function entriesForScope(
  scope: DemoScope | null,
  entries: ChangelogEntry[] = CHANGELOG,
): ChangelogEntry[] {
  if (scope === null) return sortDesc(entries);
  return sortDesc(entries.filter(e => e.scope === scope || e.scope === 'shared'));
}

function dateOfId(id: string | undefined, entries: ChangelogEntry[]): string | null {
  if (!id) return null;
  return entries.find(e => e.id === id)?.date ?? null;
}

function isUnseenAgainst(e: ChangelogEntry, last: LastSeen, entries: ChangelogEntry[]): boolean {
  const markerKey: ChangelogScope = e.scope === 'shared' ? 'shared' : e.scope;
  const markerDate = dateOfId(last[markerKey], entries);
  return markerDate === null || e.date > markerDate;
}

export function hasUnseen(scope: DemoScope, entries: ChangelogEntry[] = CHANGELOG): boolean {
  const last = readLastSeen();
  return entries.some(
    e => (e.scope === scope || e.scope === 'shared') && isUnseenAgainst(e, last, entries),
  );
}

export function unseenIdsSnapshot(entries: ChangelogEntry[] = CHANGELOG): Set<string> {
  const last = readLastSeen();
  return new Set(entries.filter(e => isUnseenAgainst(e, last, entries)).map(e => e.id));
}

export function markScopeSeen(scope: DemoScope, entries: ChangelogEntry[] = CHANGELOG): void {
  const last = readLastSeen();
  const newScopeId = latestIdFor(scope, entries);
  const newSharedId = latestIdFor('shared', entries);
  if (newScopeId) last[scope] = newScopeId;
  if (newSharedId) last.shared = newSharedId;
  writeLastSeen(last);
}

/**
 * On a fresh browser (no stored value), silently set lastSeen to the latest id in each scope so
 * new users don't see a misleading dot for entries that pre-date them.
 */
export function initLastSeenIfMissing(entries: ChangelogEntry[] = CHANGELOG): void {
  if (localStorage.getItem(LAST_SEEN_KEY) !== null) return;
  const init: LastSeen = {};
  for (const s of new Set(entries.map(e => e.scope))) {
    const latest = latestIdFor(s, entries);
    if (latest) init[s] = latest;
  }
  writeLastSeen(init);
}
