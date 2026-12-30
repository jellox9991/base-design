/* ============================================================
   BASE · reinforcement viewer: downloads and unpacks a model file.
   Runs in a worker, or in the page when workers are not available.
   File: gzip( head length, head [[name, count, components, bytes]], columns of differences split into bytes )
   ============================================================ */
export async function load(url, total, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(res.status + " " + url);
  let packed;
  if (/\.json(\?|$)/.test(url)) packed = Uint8Array.from(atob((await res.json()).data), (c) => c.charCodeAt(0));       // for hosts that refuse .bin files
  else if (!res.body) packed = new Uint8Array(await res.arrayBuffer());
  else {
    const reader = res.body.getReader(), parts = []; let got = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; onProgress(Math.min(1, got / total)); }
    packed = new Uint8Array(got); let at = 0; for (const p of parts) { packed.set(p, at); at += p.length; }
  }
  if (packed[0] === 0x1f && packed[1] === 0x8b) packed = new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  return unpack(packed);
}

export function unpack(u8) {
  const size = new DataView(u8.buffer, u8.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(u8.subarray(4, 4 + size))), out = {};
  let at = 4 + size;
  for (const [name, count, parts, bytes] of head) {
    const a = bytes === 2 ? new Uint16Array(count * parts) : new Uint32Array(count * parts);
    for (let k = 0; k < parts; k++) {
      let last = 0;
      for (let i = 0; i < count; i++) {
        let d = 0; for (let b = 0; b < bytes; b++) d |= u8[at + b * count + i] << (8 * b);
        last += (d >>> 1) ^ -(d & 1); a[i * parts + k] = last;
      }
      at += bytes * count;
    }
    out[name] = a;
  }
  return out;
}

if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) {
  self.onmessage = async ({ data: { url, total } }) => {
    try { const out = await load(url, total, (p) => self.postMessage({ progress: p })); self.postMessage({ out }, Object.values(out).map((a) => a.buffer)); }
    catch (e) { self.postMessage({ error: String(e.message || e) }); }
  };
}
