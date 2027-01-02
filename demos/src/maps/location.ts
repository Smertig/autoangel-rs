import { parseShareCodeFromHash } from '@shared/share/hash';
import type { CameraView } from './map-camera';
import type { BuildingInfo, Vec3 } from './worker-protocol';

/** What the page shows, as written in the URL hash. */
export interface MapLocation {
  map: string;
  view?: CameraView;
  /** Selected building. */
  id?: number;
}

/** Between the scene's space and the game's, whose Z has the opposite sign. */
export function flipZ([x, y, z]: Vec3): Vec3 {
  return [x, y, 0 - z];
}

/** A point in the game's coordinates, as cards show it. */
export function formatPosition(point: Vec3): string {
  // Without -0.0
  return point.map((v) => (Number(v.toFixed(1)) || 0).toFixed(1)).join(', ');
}

/** Path of a building's model in the archives. */
export function buildingPath(map: string, { path, edited }: BuildingInfo): string {
  return edited?.file ?? `litmodels/${map}/${path.replace(/\\/g, '/')}`;
}

function parsePoint(text: string | null): Vec3 | null {
  const point = text?.split(',').map(Number);
  return point?.length === 3 && point.every(Number.isFinite) ? flipZ(point as Vec3) : null;
}

export function parseLocation(hash: string): MapLocation | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const map = params.get('map')?.toLowerCase();
  if (!map) return null;
  const eye = parsePoint(params.get('eye'));
  const target = parsePoint(params.get('target'));
  const id = params.get('id');
  return {
    map,
    view: eye && target ? { eye, target } : undefined,
    id: id !== null && /^\d+$/.test(id) ? Number(id) : undefined,
  };
}

/**
 * Points are written in the game's coordinates. The share code of the current address is kept;
 * without a location the hash leads to the list of maps.
 */
export function formatLocation(location: MapLocation | null, current = window.location.hash): string {
  const share = parseShareCodeFromHash(current);
  const prefix = share ? `#share=${encodeURIComponent(share)}` : '#';
  if (!location) return prefix;
  const { map, view, id } = location;
  const point = (p: Vec3) => flipZ(p).map((v) => Number(v.toFixed(1))).join(',');
  let hash = `${prefix}${share ? '&' : ''}map=${encodeURIComponent(map)}`;
  if (view) hash += `&eye=${point(view.eye)}&target=${point(view.target)}`;
  if (id !== undefined) hash += `&id=${id}`;
  return hash;
}
