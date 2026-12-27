const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render/i;

function probeSync(): boolean {
  const canvas = document.createElement('canvas');
  const gl =
    canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true, powerPreference: 'high-performance' }) ??
    canvas.getContext('webgl', { failIfMajorPerformanceCaveat: true, powerPreference: 'high-performance' });
  if (!gl) return false;
  const names = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return !SOFTWARE_RENDERER.test(renderer);
}

let pending: Promise<boolean> | undefined;

/**
 * Resolves to whether this browser has hardware-accelerated WebGL.
 * Runs in a worker when possible so a cold browser's GPU startup never freezes the main thread,
 * and warms the GPU process for the first real WebGL2 context.
 */
export function canRunWebGL(): Promise<boolean> {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (connection?.saveData) return Promise.resolve(false);
  return (pending ??= new Promise((resolve) => {
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') {
      resolve(probeSync());
      return;
    }
    try {
      const source = `
        let ok = false;
        try {
          const canvas = new OffscreenCanvas(1, 1);
          const opts = { failIfMajorPerformanceCaveat: true, powerPreference: 'high-performance' };
          const gl = canvas.getContext('webgl2', opts) || canvas.getContext('webgl', opts);
          if (gl) {
            const names = gl.getExtension('WEBGL_debug_renderer_info');
            const renderer = String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
            ok = !${SOFTWARE_RENDERER}.test(renderer);
            gl.getExtension('WEBGL_lose_context')?.loseContext();
          }
        } catch {}
        postMessage(ok);
      `;
      const blobUrl = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
      const worker = new Worker(blobUrl);
      const done = (ok: boolean) => {
        clearTimeout(timer);
        worker.terminate();
        URL.revokeObjectURL(blobUrl);
        resolve(ok);
      };
      const timer = setTimeout(() => done(false), 8000);
      worker.onmessage = ({ data }) => done(Boolean(data));
      worker.onerror = () => {
        clearTimeout(timer);
        worker.terminate();
        URL.revokeObjectURL(blobUrl);
        resolve(probeSync());
      };
    } catch {
      resolve(probeSync());
    }
  }));
}

/** Warms up WebGL off the main thread when workers support OffscreenCanvas, without blocking fallback browsers. */
export async function warmWebGL(): Promise<void> {
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return;
  await canRunWebGL();
}

/** Resolves once the GPU has finished commands queued on `gl`, without blocking the main thread. */
export async function gpuQuiet(gl: WebGL2RenderingContext): Promise<void> {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) return;
  const start = performance.now();
  gl.flush();
  const signaled = () =>
    gl.isContextLost() || performance.now() - start > 10000 || gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED;
  do await new Promise((next) => setTimeout(next, 8));
  while (!signaled());
  gl.deleteSync(fence);
}

interface ThreeProgram {
  isReady(): boolean;
  getUniforms(): unknown;
  getAttributes(): unknown;
}

interface ThreeObject {
  isMesh?: boolean;
  isPoints?: boolean;
  isLine?: boolean;
  isSprite?: boolean;
  material?: unknown;
  traverse(cb: (object: ThreeObject) => void): void;
}

interface ThreeRenderer {
  extensions: { has(name: string): boolean };
  info: { programs: ThreeProgram[] };
  properties: { get(material: unknown): { programs?: Map<string, ThreeProgram> } };
  getContext(): WebGL2RenderingContext;
  compile(object: ThreeObject, camera: unknown, targetScene?: ThreeObject): Set<unknown>;
}

const pause = (ms: number) => new Promise<void>((next) => setTimeout(next, ms));

/**
 * Compiles every material in `root` without stalling the UI.
 * With KHR_parallel_shader_compile it starts all programs together and polls readiness;
 * without it (e.g. Firefox) it compiles one mesh at a time and yields between programs so hover and clicks stay responsive.
 */
export async function compileScene(
  renderer: ThreeRenderer,
  root: ThreeObject,
  camera: unknown,
  targetScene: ThreeObject = root,
): Promise<void> {
  const gl = renderer.getContext();
  if (renderer.extensions.has('KHR_parallel_shader_compile')) {
    const programs = new Set<ThreeProgram>();
    for (const material of renderer.compile(root, camera, targetScene)) {
      for (const program of renderer.properties.get(material).programs?.values() ?? []) programs.add(program);
    }
    await gpuQuiet(gl);
    const start = performance.now();
    while (performance.now() - start < 10000 && !gl.isContextLost() && [...programs].some((p) => !p.isReady())) {
      await pause(8);
    }
    for (const program of programs) {
      if (gl.isContextLost()) return;
      program.getUniforms();
      program.getAttributes();
      await gpuQuiet(gl);
    }
    return;
  }
  const items: ThreeObject[] = [];
  root.traverse((object) => {
    if ((object.isMesh || object.isPoints || object.isLine || object.isSprite) && object.material) items.push(object);
  });
  for (const item of items) {
    if (gl.isContextLost()) return;
    const before = new Set(renderer.info.programs);
    renderer.compile(item, camera, targetScene);
    const added = renderer.info.programs.filter((program) => !before.has(program));
    if (!added.length) continue;
    await gpuQuiet(gl);
    await pause(24);
    for (const program of added) {
      if (gl.isContextLost()) return;
      program.getUniforms();
      program.getAttributes();
      await gpuQuiet(gl);
    }
  }
}
