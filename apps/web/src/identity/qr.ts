/** QR codes: drawing a code and reading one from a camera frame. */
import jsQR from 'jsqr';
import QRCode from 'qrcode';

export interface QrMatrix {
  size: number;
  /** Row-major, true is a dark module. */
  data: boolean[];
}

/** Dark/light modules of a QR code. Error correction L keeps long signed codes scannable. */
export function qrMatrix(text: string): QrMatrix {
  const code = QRCode.create(text, { errorCorrectionLevel: 'L' });
  const size = code.modules.size;
  const data: boolean[] = [];
  for (let i = 0; i < size * size; i++) data.push(code.modules.data[i] === 1);
  return { size, data };
}

/** One SVG path that draws all dark modules, with a quiet zone of 4 modules around. */
export function qrPath(matrix: QrMatrix, quiet = 4): { path: string; viewBox: string } {
  const parts: string[] = [];
  for (let y = 0; y < matrix.size; y++) {
    let x = 0;
    while (x < matrix.size) {
      if (!matrix.data[y * matrix.size + x]) {
        x++;
        continue;
      }
      const start = x;
      while (x < matrix.size && matrix.data[y * matrix.size + x]) x++;
      parts.push(`M${start + quiet} ${y + quiet}h${x - start}v1h${start - x}z`);
    }
  }
  const total = matrix.size + quiet * 2;
  return { path: parts.join(''), viewBox: `0 0 ${total} ${total}` };
}

/** Reads a QR code from RGBA pixels, or null. */
export function decodeQr(pixels: Uint8ClampedArray, width: number, height: number): string | null {
  return jsQR(pixels, width, height, { inversionAttempts: 'attemptBoth' })?.data ?? null;
}

/** Renders a matrix to RGBA pixels (for tests and for a decoding round trip). */
export function renderMatrix(matrix: QrMatrix, scale = 6, quiet = 4) {
  const total = (matrix.size + quiet * 2) * scale;
  const pixels = new Uint8ClampedArray(total * total * 4).fill(255);
  for (let y = 0; y < matrix.size; y++) {
    for (let x = 0; x < matrix.size; x++) {
      if (!matrix.data[y * matrix.size + x]) continue;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const px = ((y + quiet) * scale + dy) * total + (x + quiet) * scale + dx;
          pixels[px * 4] = 0;
          pixels[px * 4 + 1] = 0;
          pixels[px * 4 + 2] = 0;
        }
      }
    }
  }
  return { pixels, width: total, height: total };
}
