// src/lib/skeletron/homography.ts
export type Mat3 = number[]; // 9 elementi, riga-major

/**
 * Calcola l'omografia 3x3 da 4 coppie (src -> dst) via DLT.
 * Equivalente a OpenCV getPerspectiveTransform.
 */
export function getPerspectiveTransform4(
  src: [number, number][],
  dst: [number, number][]
): Mat3 {
  const A: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i];
    const [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, -u]);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y, -v]);
  }
  const M: number[][] = [];
  for (let i = 0; i < 8; i++) {
    const row = A[i].slice(0, 8);
    const rhs = -A[i][8];
    M.push([...row, rhs]);
  }
  const h = solveLinear8(M);
  return [...h, 1];
}

function solveLinear8(M: number[][]): number[] {
  const n = 8;
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    }
    [M[col], M[pivot]] = [M[pivot], M[col]];
    const div = M[col][col] || 1e-12;
    for (let c = col; c <= n; c++) M[col][c] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r][col];
      for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c];
    }
  }
  return M.map((row) => row[n]);
}

/** Applica l'omografia a un punto (x, y) in coordinate sorgente. */
export function applyHomography(
  H: Mat3,
  x: number,
  y: number
): [number, number] {
  const w = H[6] * x + H[7] * y + H[8] || 1e-12;
  return [
    (H[0] * x + H[1] * y + H[2]) / w,
    (H[3] * x + H[4] * y + H[5]) / w,
  ];
}
