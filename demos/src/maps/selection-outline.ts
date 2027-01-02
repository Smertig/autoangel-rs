import type * as ThreeModule from 'three';

const COLOR = '#ff9d2e';
/** In CSS pixels. */
const WIDTH = 2.5;

/** What a selected object is drawn with. */
export interface OutlinedMesh {
  mesh: ThreeModule.Mesh;
  /** The object's part of the index; the whole mesh by default. */
  range?: { start: number; count: number };
  /** Less opaque points of the texture are not parts of the object. */
  alphaTest: number;
}

/** A line around the selected object, also where something is in front of it. */
export class SelectionOutline {
  /** The object in red on black. */
  private readonly silhouette: ThreeModule.WebGLRenderTarget;
  private readonly fill: ThreeModule.MeshBasicMaterial;
  private readonly texturedFill: ThreeModule.MeshBasicMaterial;
  private readonly line: ThreeModule.Mesh<ThreeModule.PlaneGeometry, ThreeModule.ShaderMaterial>;
  private readonly lineCamera: ThreeModule.Camera;
  private readonly size: ThreeModule.Vector2;

  constructor(private readonly THREE: typeof ThreeModule) {
    this.silhouette = new THREE.WebGLRenderTarget(1, 1, { format: THREE.RedFormat, depthBuffer: false, samples: 4 });
    this.fill = this.createFill();
    this.texturedFill = this.createFill();
    this.lineCamera = new THREE.Camera();
    this.size = new THREE.Vector2();
    this.line = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: {
        silhouette: { value: this.silhouette.texture },
        reach: { value: new THREE.Vector2() },
        color: { value: new THREE.Color(COLOR) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }`,
      fragmentShader: `
        #include <common>
        varying vec2 vUv;
        uniform sampler2D silhouette;
        uniform vec2 reach;
        uniform vec3 color;
        void main() {
          float outside = 1.0 - texture2D(silhouette, vUv).r;
          float near = 0.0;
          float sides = 0.0;
          for (int i = 0; outside > 0.0 && i < 16; i++) {
            float angle = float(i) * PI2 / 16.0;
            vec2 side = vec2(cos(angle), sin(angle)) * reach;
            float line = max(texture2D(silhouette, vUv + side * 0.5).r, texture2D(silhouette, vUv + side).r);
            near = max(near, line);
            sides += max(line, max(texture2D(silhouette, vUv + side * 2.0).r, texture2D(silhouette, vUv + side * 3.0).r));
          }
          // Small gaps, as between leaves, have the object on all sides. Lines there would hide it.
          float alpha = outside * near * (1.0 - smoothstep(12.0, 15.0, sides));
          if (alpha == 0.0) discard;
          gl_FragColor = vec4(color, alpha);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }));
    this.line.frustumCulled = false;
  }

  /** Draw over the finished frame. */
  render(renderer: ThreeModule.WebGLRenderer, camera: ThreeModule.Camera, meshes: readonly OutlinedMesh[]): void {
    if (meshes.length === 0) return;
    const { silhouette, line, size } = this;
    renderer.getDrawingBufferSize(size);
    silhouette.setSize(size.x, size.y);
    const { autoClear } = renderer;
    const target = renderer.getRenderTarget();
    renderer.autoClear = false;
    renderer.setRenderTarget(silhouette);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    for (const outlined of meshes) this.drawFilled(renderer, camera, outlined);
    renderer.setRenderTarget(target);
    line.material.uniforms.reach.value.set(1, 1).divide(size).multiplyScalar(WIDTH * renderer.getPixelRatio());
    renderer.render(line, this.lineCamera);
    renderer.autoClear = autoClear;
  }

  dispose(): void {
    this.silhouette.dispose();
    this.fill.dispose();
    this.texturedFill.dispose();
    this.line.geometry.dispose();
    this.line.material.dispose();
  }

  /** The mesh itself is drawn, as a copy would need its own bones and buffers. */
  private drawFilled(
    renderer: ThreeModule.WebGLRenderer, camera: ThreeModule.Camera, { mesh, range, alphaTest }: OutlinedMesh,
  ): void {
    const { geometry, material } = mesh;
    const { start, count } = geometry.drawRange;
    const { map } = material as ThreeModule.MeshBasicMaterial;
    const fill = map && alphaTest > 0 ? this.texturedFill : this.fill;
    if (fill === this.texturedFill) Object.assign(fill, { map, alphaTest });
    mesh.material = fill;
    if (range) geometry.setDrawRange(range.start, range.count);
    renderer.render(mesh, camera);
    geometry.setDrawRange(start, count);
    mesh.material = material;
  }

  private createFill(): ThreeModule.MeshBasicMaterial {
    const material = new this.THREE.MeshBasicMaterial({ side: this.THREE.DoubleSide, depthTest: false, depthWrite: false });
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', 'gl_FragColor = vec4(1.0);');
    };
    return material;
  }
}
