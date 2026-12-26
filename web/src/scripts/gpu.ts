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
