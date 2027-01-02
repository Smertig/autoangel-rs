import type * as ThreeModule from 'three';
import { ensureThree, getThree } from '@shared/components/model-viewer/internal/three';
import { decodeToCanvas } from '@shared/util/canvas';
import { CANVAS_IMAGE_EXTENSIONS, fileStem, getExtension, IMAGE_EXTENSIONS, IMAGE_MIME } from '@shared/util/files';
import { basename } from '@shared/util/path';
import type { AutoangelModule } from '../../types/autoangel';
import type { Vec3 } from '../worker-protocol';

/** Triangles with one texture, in the game's coordinates. */
export interface ImportedMesh {
  /** Null if only `colors` tell how it looks. */
  texture: { name: string; image: HTMLImageElement } | null;
  /** Of each vertex. */
  positions: Vec3[];
  normals: Vec3[];
  uvs: Array<[number, number]>;
  /** As the texture's colors are, from 0 to 1. */
  colors: Vec3[];
  /** Clockwise seen from the front. */
  indices: number[];
}

export interface ImportedModel {
  /** Of the file, without the extension. */
  name: string;
  meshes: ImportedMesh[];
  /** Files that the model refers to and that were not given or cannot be read. */
  missing: string[];
}

const IMPORTED_EXTENSIONS = ['.fbx', '.obj'];
/** As in .fbx files. */
const CENTIMETERS = 100;

const fileName = (path: string) => basename(path.replace(/\\/g, '/')).toLowerCase();

/** Addresses of the given files for loaders of three.js, which ask for them by paths from the model. */
class GivenFiles {
  readonly missing = new Set<string>();
  /** Names of textures by their addresses. */
  readonly names = new Map<string, string>();
  private readonly urls = new Map<string, string>();
  private readonly embedded = new Set<string>();

  async add(files: readonly File[], wasm: AutoangelModule): Promise<void> {
    for (const file of files) {
      const extension = getExtension(file.name);
      let blob: Blob;
      if (CANVAS_IMAGE_EXTENSIONS.has(extension)) {
        // A browser cannot show them itself.
        const data = new Uint8Array(await file.arrayBuffer());
        const { canvas } = decodeToCanvas(data, extension, wasm.decodeDds, wasm.decodeTga);
        blob = await new Promise((resolve) => canvas.toBlob((png) => resolve(png!)));
      } else if (IMAGE_EXTENSIONS.has(extension)) {
        blob = file.type ? file : new Blob([file], { type: IMAGE_MIME[extension] });
      } else {
        continue;
      }
      this.urls.set(file.name.toLowerCase(), URL.createObjectURL(blob));
    }
  }

  resolve(path: string): string {
    // It is inside the model, and the loader made its address.
    if (path.startsWith('blob:')) this.embedded.add(path);
    if (/^(blob|data):/.test(path)) return path;
    const name = fileName(path);
    // The same picture is often saved in another format.
    const url = this.urls.get(name) ?? [...this.urls].find(([other]) => fileStem(other) === fileStem(name))?.[1];
    if (url === undefined) {
      this.missing.add(name);
      return 'data:,';
    }
    this.names.set(url, name);
    return url;
  }

  dispose(): void {
    for (const url of [...this.urls.values(), ...this.embedded]) URL.revokeObjectURL(url);
  }
}

/** Loads the model with its textures. */
async function load(file: File, files: readonly File[], given: GivenFiles): Promise<{ root: ThreeModule.Object3D; meters: number }> {
  const { THREE } = getThree();
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((path) => given.resolve(path));
  // Of all formats, as `given` has them in one that the browser shows.
  manager.addHandler(/\.\w+$/, new THREE.TextureLoader(manager));
  let started = false;
  const loaded = new Promise<void>((resolve) => {
    manager.onStart = () => { started = true; };
    manager.onLoad = resolve;
  });

  let root: ThreeModule.Object3D;
  let meters = 1;
  if (getExtension(file.name) === '.fbx') {
    const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
    root = new FBXLoader(manager).parse(await file.arrayBuffer(), '');
    meters = (root.userData.unitScaleFactor ?? 1) / CENTIMETERS;
  } else {
    const [{ OBJLoader }, { MTLLoader }] = await Promise.all([
      import('three/addons/loaders/OBJLoader.js'), import('three/addons/loaders/MTLLoader.js'),
    ]);
    const text = await file.text();
    const loader = new OBJLoader(manager);
    const libraries: string[] = [];
    for (const [, path] of text.matchAll(/^mtllib\s+(.+?)\s*$/gm)) {
      const library = files.find(({ name }) => name.toLowerCase() === fileName(path));
      if (library) libraries.push(await library.text());
      else given.missing.add(fileName(path));
    }
    if (libraries.length > 0) loader.setMaterials(new MTLLoader(manager).parse(libraries.join('\n'), ''));
    root = loader.parse(text);
  }
  if (started) await loaded;
  return { root, meters };
}

/** What a material looks like, apart from light. */
function describeMaterial(material: ThreeModule.Material, given: GivenFiles) {
  const { THREE } = getThree();
  const { map, color } = material as ThreeModule.MeshPhongMaterial;
  const image = map?.image as HTMLImageElement | undefined;
  if (!map || !image?.naturalWidth) {
    const { r, g, b } = (color ?? new THREE.Color(1, 1, 1)).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
    return { texture: null, color: [r, g, b] as Vec3, matrix: null, vertexColors: material.vertexColors };
  }
  map.updateMatrix();
  // Programs leave a gray color under a texture, which they do not use.
  const name = given.names.get(image.src) ?? (map.name || 'texture');
  return { texture: { name, image }, color: [1, 1, 1] as Vec3, matrix: map.matrix, vertexColors: material.vertexColors };
}

/** Collects triangles by texture, with every vertex once. */
class MeshCollector {
  readonly meshes = new Map<string, ImportedMesh>();
  private readonly known = new Map<string, number>();

  add(texture: ImportedMesh['texture'], corners: Array<{ position: Vec3; normal: Vec3; uv: [number, number]; color: Vec3 }>): void {
    const key = texture?.image.src ?? '';
    let mesh = this.meshes.get(key);
    if (!mesh) {
      mesh = { texture, positions: [], normals: [], uvs: [], colors: [], indices: [] };
      this.meshes.set(key, mesh);
    }
    for (const { position, normal, uv, color } of corners) {
      const vertex = `${key}|${position}|${normal}|${uv}|${color}`;
      let index = this.known.get(vertex);
      if (index === undefined) {
        index = mesh.positions.length;
        this.known.set(vertex, index);
        mesh.positions.push(position);
        mesh.normals.push(normal);
        mesh.uvs.push(uv);
        mesh.colors.push(color);
      }
      mesh.indices.push(index);
    }
  }
}

function collect(root: ThreeModule.Object3D, meters: number, given: GivenFiles): ImportedMesh[] {
  const { THREE } = getThree();
  const collector = new MeshCollector();
  root.updateMatrixWorld(true);
  root.traverse((object) => {
    const mesh = object as ThreeModule.Mesh;
    if (!mesh.isMesh) return;
    const { geometry, matrixWorld } = mesh;
    if (!geometry.attributes.position) return;
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    const { normal: normals, uv: uvs, color: colors } = geometry.attributes;
    const count = geometry.index?.count ?? geometry.attributes.position.count;
    const materials = [mesh.material].flat().map((material) => describeMaterial(material, given));
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrixWorld);
    const isMirrored = matrixWorld.determinant() < 0;

    const readCorner = (at: number, { color, matrix, vertexColors }: (typeof materials)[number]) => {
      const i = geometry.index?.getX(at) ?? at;
      // With bones and shape keys.
      const position = mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(matrixWorld).multiplyScalar(meters);
      const normal = new THREE.Vector3().fromBufferAttribute(normals as ThreeModule.BufferAttribute, i).applyMatrix3(normalMatrix).normalize();
      const uv = uvs ? new THREE.Vector2().fromBufferAttribute(uvs as ThreeModule.BufferAttribute, i) : new THREE.Vector2();
      if (matrix) uv.applyMatrix3(matrix);
      const painted = colors && vertexColors
        ? new THREE.Color().fromBufferAttribute(colors as ThreeModule.BufferAttribute, i).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace)
        : { r: 1, g: 1, b: 1 };
      return {
        // The game's Z looks the other way, and its textures start at the top.
        position: [position.x, position.y, -position.z] as Vec3,
        normal: [normal.x, normal.y, -normal.z] as Vec3,
        uv: [uv.x, 1 - uv.y] as [number, number],
        color: [color[0] * painted.r, color[1] * painted.g, color[2] * painted.b] as Vec3,
      };
    };
    const groups = geometry.groups.length > 0 ? geometry.groups : [{ start: 0, count, materialIndex: 0 }];
    for (const group of groups) {
      const material = materials[group.materialIndex ?? 0];
      if (!material) continue;
      const end = Math.min(group.start + group.count, count);
      for (let i = group.start; i + 2 < end; i += 3) {
        const [a, b, c] = [i, i + 1, i + 2].map((at) => readCorner(at, material));
        // The mirrored Z turns triangles inside out.
        collector.add(material.texture, isMirrored ? [a, b, c] : [a, c, b]);
      }
    }
  });
  return [...collector.meshes.values()];
}

/** Puts the middle of the bottom at the origin: programs export models where they stood in a scene. */
function center(meshes: ImportedMesh[]): void {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const position of meshes.flatMap(({ positions }) => positions)) {
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis], position[axis]);
      max[axis] = Math.max(max[axis], position[axis]);
    }
  }
  const origin = [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2];
  for (const mesh of meshes) {
    mesh.positions = mesh.positions.map((position) => position.map((v, axis) => v - origin[axis]) as Vec3);
  }
}

/** Reads an `.fbx` or `.obj` file, whose textures and `.mtl` are among `files` unless they are inside of it. */
export async function readModel(files: readonly File[], wasm: AutoangelModule): Promise<ImportedModel> {
  const models = files.filter(({ name }) => IMPORTED_EXTENSIONS.includes(getExtension(name)));
  if (models.length === 0) throw new Error('There is no .fbx or .obj file.');
  if (models.length > 1) throw new Error('Import one .fbx or .obj file at a time.');
  const [file] = models;
  await ensureThree();
  const given = new GivenFiles();
  try {
    await given.add(files, wasm);
    const { root, meters } = await load(file, files, given);
    const meshes = collect(root, meters, given);
    if (meshes.length === 0) throw new Error(`There are no triangles in ${file.name}.`);
    center(meshes);
    return { name: fileStem(file.name), meshes, missing: [...given.missing] };
  } finally {
    given.dispose();
  }
}
