/* 一个只干两件事的极简 PNG 工具：找内容边界（切掉 C2 游戏自带的黑边）、按框裁图。
 * 不引第三方依赖 —— 只用 node:zlib。只支持 8bit RGB/RGBA（Chrome 截图就是这两种）。 */
import zlib from 'node:zlib';

const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export function decode(buf) {
  if (buf.compare(SIG, 0, 8, 0, 8) !== 0) throw new Error('not png');
  let off = 8;
  let w = 0, h = 0, depth = 0, color = 0;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]; color = data[9];
      if (depth !== 8 || (color !== 2 && color !== 6)) throw new Error(`unsupported png ${depth}/${color}`);
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  const bpp = color === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const out = Buffer.alloc(w * h * 4);
  const prev = Buffer.alloc(stride);
  const cur = Buffer.alloc(stride);
  let p = 0;
  for (let y = 0; y < h; y++) {
    const f = raw[p++];
    raw.copy(cur, 0, p, p + stride); p += stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0;
      const b = prev[x];
      const c = x >= bpp ? prev[x - bpp] : 0;
      let v = cur[x];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
        v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
      }
      cur[x] = v & 255;
    }
    const o = y * w * 4;
    for (let x = 0; x < w; x++) {
      const s = x * bpp;
      out[o + x * 4] = cur[s];
      out[o + x * 4 + 1] = cur[s + 1];
      out[o + x * 4 + 2] = cur[s + 2];
      out[o + x * 4 + 3] = bpp === 4 ? cur[s + 3] : 255;
    }
    cur.copy(prev);
  }
  return { width: w, height: h, data: out };
}

/* 以四角颜色为"边"的基准，找出真正有内容的矩形。C2 的 letterbox 边是纯黑，很好认。 */
export function contentBox(img, tol = 10) {
  const { width: w, height: h, data } = img;
  const at = (x, y) => { const i = (y * w + x) * 4; return [data[i], data[i + 1], data[i + 2]]; };
  const bg = at(0, 0);
  const isBg = (x, y) => {
    const c = at(x, y);
    return Math.abs(c[0] - bg[0]) <= tol && Math.abs(c[1] - bg[1]) <= tol && Math.abs(c[2] - bg[2]) <= tol;
  };
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!isBg(x, y)) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return { x: 0, y: 0, w, h, bg };
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, bg };
}

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 255;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/* 裁一块并按"长边 = maxSide"做面积平均缩小 —— 面积平均比最近邻干净得多，
   缩略图里那些渐变天空不会起锯齿。maxSide 大于原尺寸时不动。 */
export function crop(img, box, maxSide) {
  const { data, width: sw } = img;
  const scale = maxSide ? Math.min(1, maxSide / Math.max(box.w, box.h)) : 1;
  const w = Math.max(1, Math.round(box.w * scale));
  const h = Math.max(1, Math.round(box.h * scale));
  const rows = Buffer.alloc((w * 3 + 1) * h);
  const stepX = box.w / w;
  const stepY = box.h / h;
  let o = 0;
  for (let y = 0; y < h; y++) {
    rows[o++] = 0;
    const sy0 = box.y + Math.floor(y * stepY);
    const sy1 = Math.max(sy0 + 1, box.y + Math.floor((y + 1) * stepY));
    for (let x = 0; x < w; x++) {
      const sx0 = box.x + Math.floor(x * stepX);
      const sx1 = Math.max(sx0 + 1, box.x + Math.floor((x + 1) * stepX));
      let r = 0, g = 0, b = 0, n = 0;
      for (let sy = sy0; sy < sy1 && sy < box.y + box.h; sy++) {
        const rowOff = sy * sw;
        for (let sx = sx0; sx < sx1 && sx < box.x + box.w; sx++) {
          const i = (rowOff + sx) * 4;
          r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
        }
      }
      rows[o++] = r / n | 0; rows[o++] = g / n | 0; rows[o++] = b / n | 0;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    SIG, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))
  ]);
}
