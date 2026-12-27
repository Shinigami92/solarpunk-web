export type GpuSupport =
  | { ok: true; description: string }
  | { ok: false; reason: 'no-api' | 'no-adapter' | 'software' };

/** Checks for a usable WebGPU adapter. The API can exist without any adapter behind it. */
export async function probeGpu(): Promise<GpuSupport> {
  if (!('gpu' in navigator) || !navigator.gpu) return { ok: false, reason: 'no-api' };
  try {
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) return { ok: false, reason: 'no-adapter' };
    if (adapter.info.isFallbackAdapter) return { ok: false, reason: 'software' };
    const { vendor, architecture } = adapter.info;
    return { ok: true, description: [vendor, architecture].filter(Boolean).join(' ') || 'unknown' };
  } catch {
    return { ok: false, reason: 'no-adapter' };
  }
}
