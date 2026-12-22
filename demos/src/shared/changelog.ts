export type ChangelogScope = 'elements' | 'pck' | 'pck-diff' | 'shared';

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
    id: '2026-12-22-pck-gfx-flicker-speed',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Flickering GFX effects at their own speed',
    body: 'Glows and sparks flicker in size and opacity, and effects on models play at the speed set in their GFX file.',
  },
  {
    id: '2026-12-22-pck-share-transfers-popover',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Readable download list for share guests',
    body: 'The list fits the window, stays open when you move the pointer onto it, and lines up file paths.',
  },
  {
    id: '2026-12-22-pck-gfx-trails',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Trails behind moving GFX parts',
    body: 'Trail elements (type 110) draw a fading ribbon along their path, such as firework tails and the ribbons around some weapons, and dark squares around sparks are gone.',
  },
  {
    id: '2026-12-22-pck-gfx-particle-textures',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Animated textures on GFX particles',
    body: 'Particles play their flipbook frame by frame instead of showing the whole sheet, and tiled particle textures scroll.',
  },
  {
    id: '2026-12-22-pck-gfx-keypoints',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Repeating and fading GFX effects',
    body: 'Effects repeat, fade, move and spin on the timing set in their files, so flashes die out and flags or notes no longer vanish after one pass.',
  },
  {
    id: '2026-12-22-pck-gfx-lightning',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Lightning and light ribbons in GFX',
    body: 'Lightning elements (types 150 and 152) are drawn, and effect parts with a start delay appear at their own time instead of all at once.',
  },
  {
    id: '2026-12-22-pck-gfx-true-size',
    date: '2026-12-22',
    scope: 'pck',
    title: 'True size of GFX particles and decals',
    body: 'Particles and decals are twice as large, as in the game, sparks stretch along their path, and glows that always face the screen are drawn.',
  },
  {
    id: '2026-12-22-pck-gfx-scroll-and-dummies',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Flowing GFX textures and effects on particles',
    body: 'Tiled decal textures scroll as in the game, decals are no longer upside down, and particles can carry nested effects such as halos.',
  },
  {
    id: '2026-12-22-pck-gfx-hooks-and-tint',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Weapon glow placement and particle colors',
    body: 'Glow wraps both sides of blades whose attachment point is slightly skewed, and fading particles keep their color instead of turning white.',
  },
  {
    id: '2026-12-22-pck-gfx-model-fixes',
    date: '2026-12-22',
    scope: 'pck',
    title: 'More accurate effects and opening view for models',
    body: 'Effects sit in their proper place, tiled textures no longer flicker, stray oversized halos are gone, and animated models open in view with a real action.',
  },
  {
    id: '2026-12-22-pck-gfx-space-warp-hidden',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Space-warp GFX elements hidden',
    body: 'Elements the game uses to distort the picture behind them no longer show up as glowing normal maps or smoke.',
  },
  {
    id: '2026-12-22-pck-curve-particle-emitter',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Curve particle emitters in GFX',
    body: 'Particles are born along the curve, such as a blade edge, instead of piling up at one point.',
  },
  {
    id: '2026-12-22-pck-particle-direction',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Correct flight direction for GFX particles',
    body: 'Particles that used to hang in place move at the speed set in the GFX file.',
  },
  {
    id: '2026-12-22-pck-share-progressive-lists',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Browse shared packages while others load',
    body: 'Share guests see all package names at once, and each package opens as soon as its file list arrives.',
  },
  {
    id: '2026-12-22-pck-reflect-textures-opaque',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Reflections on r_ textures',
    body: 'Weapons and other skins with r_ textures render opaque and shine with the game\'s reflection map when textures.pck is open.',
  },
  {
    id: '2026-12-22-pck-share-join-progress',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Join progress for share guests',
    body: 'Opening a share link shows the current step and how much of the package list has loaded.',
  },
  {
    id: '2026-12-22-pck-model-ground-grid',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Ground grid in the model viewer',
    body: 'A grid under the model shows its orientation on both dark and light backgrounds.',
  },
  {
    id: '2026-12-22-pck-hooked-gfx-orientation',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Hooked GFX alignment',
    body: 'Weapon effects on hooks follow the model instead of sticking out at an angle, and camera-facing decal glows run along their axis.',
  },
  {
    id: '2026-12-22-pck-ecm-co-gfx',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Persistent ECM effects (CoGfx)',
    body: 'Weapon glows and other always-on GFX render in the model viewer and hover preview, also on models without clips.',
  },
  {
    id: '2026-12-22-pck-share-references',
    date: '2026-12-22',
    scope: 'pck',
    title: 'References panel for share guests',
    body: "Guests browse the host's reference index while the host has indexing on.",
  },
  {
    id: '2026-12-22-pck-v3-short-entries',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Open V3 PCK files with 280-byte entries',
    body: 'Packages from some private-server builds failed with "Invalid decompressed entry".',
  },
  {
    id: '2026-12-22-pck-share-session-status',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Share session status for hosts and guests',
    body: 'Both sides reconnect on their own with the same link; hosts see guests and traffic, guests see download progress and package changes.',
  },
  {
    id: '2026-12-22-pck-http-relay-share',
    date: '2026-12-22',
    scope: 'pck',
    title: 'Relayed HTTPS sharing for PCK archives',
    body: 'Share links now route through a Cloudflare HTTPS relay so they work behind VPNs and strict NATs.',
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
