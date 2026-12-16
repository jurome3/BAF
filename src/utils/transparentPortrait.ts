const cutoutCache = new Map<string, string>();

/**
 * Removes uniform studio/wall backdrop around a portrait using edge-connected flood-fill
 * and outputs a transparent PNG data URL (alpha = 0 outside the silhouette).
 */
export async function removePortraitBackgroundToPng(src: string): Promise<string> {
  if (!src) return src;
  if (src.startsWith('/assets/portraits/')) return src;

  const cached = cutoutCache.get(src);
  if (cached) return cached;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const targetW = 600;
      const targetH = 800;
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(src);
        return;
      }

      // Cover crop to 3:4
      const imgRatio = img.width / img.height;
      const targetRatio = targetW / targetH;
      let sx = 0,
        sy = 0,
        sw = img.width,
        sh = img.height;
      if (imgRatio > targetRatio) {
        sw = img.height * targetRatio;
        sx = (img.width - sw) / 2;
      } else {
        sh = img.width / targetRatio;
        sy = 0;
      }

      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

      try {
        const frame = ctx.getImageData(0, 0, targetW, targetH);
        const d = frame.data;

        // If image already has transparent corners, keep it as-is
        const topLeftAlpha = d[(4 * targetW + 4) * 4 + 3];
        const topRightAlpha = d[(4 * targetW + (targetW - 5)) * 4 + 3];
        if (topLeftAlpha < 40 && topRightAlpha < 40) {
          cutoutCache.set(src, src);
          resolve(src);
          return;
        }

        // Sample outer backdrop color along top and upper side edges
        const samples: [number, number][] = [];
        for (let x = 4; x < targetW - 4; x += 20) samples.push([x, 4]);
        for (let y = 10; y < Math.floor(targetH * 0.5); y += 20) {
          samples.push([4, y]);
          samples.push([targetW - 5, y]);
        }

        let mr = 0,
          mg = 0,
          mb = 0;
        for (const [px, py] of samples) {
          const si = (py * targetW + px) * 4;
          mr += d[si];
          mg += d[si + 1];
          mb += d[si + 2];
        }
        mr /= samples.length;
        mg /= samples.length;
        mb /= samples.length;

        const total = targetW * targetH;
        const visited = new Uint8Array(total);
        const bgMask = new Uint8Array(total);
        const queue = new Int32Array(total);
        let head = 0;
        let tail = 0;

        const isLikeBackdrop = (idx: number, refIdx: number): boolean => {
          const i = idx * 4;
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          const distGlobal = Math.hypot(r - mr, g - mg, b - mb);
          if (distGlobal > 68) return false;
          if (refIdx >= 0) {
            const ri = refIdx * 4;
            const stepDist = Math.hypot(r - d[ri], g - d[ri + 1], b - d[ri + 2]);
            if (stepDist > 24) return false;
          }
          return true;
        };

        const tryPush = (idx: number, refIdx: number) => {
          if (visited[idx]) return;
          if (!isLikeBackdrop(idx, refIdx)) return;
          visited[idx] = 1;
          bgMask[idx] = 1;
          queue[tail++] = idx;
        };

        for (let x = 0; x < targetW; x++) tryPush(x, -1);
        for (let y = 0; y < targetH; y++) {
          tryPush(y * targetW, -1);
          tryPush(y * targetW + (targetW - 1), -1);
        }

        while (head < tail) {
          const cur = queue[head++];
          const x = cur % targetW;
          const y = (cur - x) / targetW;
          if (x > 0) tryPush(cur - 1, cur);
          if (x < targetW - 1) tryPush(cur + 1, cur);
          if (y > 0) tryPush(cur - targetW, cur);
          if (y < targetH - 1) tryPush(cur + targetW, cur);
        }

        for (let y = 0; y < targetH; y++) {
          for (let x = 0; x < targetW; x++) {
            const idx = y * targetW + x;
            const i = idx * 4;
            if (bgMask[idx]) {
              d[i + 3] = 0;
            } else {
              let bgNeighbors = 0;
              if (x > 0 && bgMask[idx - 1]) bgNeighbors++;
              if (x < targetW - 1 && bgMask[idx + 1]) bgNeighbors++;
              if (y > 0 && bgMask[idx - targetW]) bgNeighbors++;
              if (y < targetH - 1 && bgMask[idx + targetW]) bgNeighbors++;
              if (bgNeighbors > 0) {
                d[i + 3] = Math.max(70, 255 - bgNeighbors * 55);
              }
            }
          }
        }

        ctx.putImageData(frame, 0, 0);
        const webpUrl = canvas.toDataURL('image/webp', 0.9);
        const outUrl = webpUrl.startsWith('data:image/webp')
          ? webpUrl
          : canvas.toDataURL('image/png');
        cutoutCache.set(src, outUrl);
        resolve(outUrl);
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

const signatureTrimCache = new Map<string, string>();

/**
 * Crops empty transparent (or white paper) margins around a signature image
 * so the actual ink bounding box rests directly on the signature line.
 */
export async function trimSignatureToInkBox(src: string): Promise<string> {
  if (!src) return src;

  const cached = signatureTrimCache.get(src);
  if (cached) return cached;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (!w || !h) {
        resolve(src);
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(src);
        return;
      }

      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      try {
        const frame = ctx.getImageData(0, 0, w, h);
        const d = frame.data;

        const hasWhiteCorner =
          (d[3] > 200 && d[0] > 230 && d[1] > 230 && d[2] > 230) ||
          (d[(w - 1) * 4 + 3] > 200 &&
            d[(w - 1) * 4] > 230 &&
            d[(w - 1) * 4 + 1] > 230 &&
            d[(w - 1) * 4 + 2] > 230);

        let minX = w;
        let minY = h;
        let maxX = -1;
        let maxY = -1;

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            if (hasWhiteCorner) {
              const r = d[i];
              const g = d[i + 1];
              const b = d[i + 2];
              if (r > 225 && g > 225 && b > 225) {
                d[i + 3] = 0;
              }
            }
            if (d[i + 3] > 14) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }

        if (maxX < minX || maxY < minY) {
          resolve(src);
          return;
        }

        if (hasWhiteCorner) {
          ctx.putImageData(frame, 0, 0);
        }

        const cropW = maxX - minX + 1;
        const cropH = maxY - minY + 1;
        const outCanvas = document.createElement('canvas');
        outCanvas.width = cropW;
        outCanvas.height = cropH;
        const outCtx = outCanvas.getContext('2d');
        if (!outCtx) {
          resolve(src);
          return;
        }

        outCtx.drawImage(canvas, minX, minY, cropW, cropH, 0, 0, cropW, cropH);
        const outUrl = outCanvas.toDataURL('image/png');
        signatureTrimCache.set(src, outUrl);
        resolve(outUrl);
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

