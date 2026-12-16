/**
 * S-JTSK (Krovak, EPSG:5514) to WGS 84, for the address points of RÚIAN.
 * Formulas of EPSG guidance note 7-2 (method 9819) and the seven-parameter
 * transformation Bessel 1841 to WGS 84 of EPSG:5514 (about one metre).
 */
const RAD = Math.PI / 180;

const BESSEL = { a: 6_377_397.155, f: 1 / 299.1528128 };
const WGS84 = { a: 6_378_137, f: 1 / 298.257223563 };

const PHI_C = 49.5 * RAD;
const LAMBDA_0 = (24 + 50 / 60) * RAD; // 24°50' east of Greenwich (42°30' east of Ferro)
const ALPHA_C = (30 + 17 / 60 + 17.3031 / 3600) * RAD;
const PHI_P = 78.5 * RAD;
const K_P = 0.9999;

const e2 = BESSEL.f * (2 - BESSEL.f);
const e = Math.sqrt(e2);
const A = (BESSEL.a * Math.sqrt(1 - e2)) / (1 - e2 * Math.sin(PHI_C) ** 2);
const B = Math.sqrt(1 + (e2 * Math.cos(PHI_C) ** 4) / (1 - e2));
const GAMMA_0 = Math.asin(Math.sin(PHI_C) / B);
const T_0 =
  (Math.tan(Math.PI / 4 + GAMMA_0 / 2) *
    ((1 + e * Math.sin(PHI_C)) / (1 - e * Math.sin(PHI_C))) ** ((e * B) / 2)) /
  Math.tan(Math.PI / 4 + PHI_C / 2) ** B;
const N = Math.sin(PHI_P);
const R_0 = (K_P * A) / Math.tan(PHI_P);

/** Geodetic position on Bessel 1841 (degrees) to southing and westing (metres, both positive in the Czech Republic). */
export function krovakForward(
  latDeg: number,
  lonDeg: number,
): { southing: number; westing: number } {
  const phi = latDeg * RAD;
  const lambda = lonDeg * RAD;
  const u =
    2 *
    (Math.atan(
      T_0 *
        Math.tan(phi / 2 + Math.PI / 4) ** B *
        ((1 - e * Math.sin(phi)) / (1 + e * Math.sin(phi))) ** ((e * B) / 2),
    ) -
      Math.PI / 4);
  const v = B * (LAMBDA_0 - lambda);
  const s = Math.asin(
    Math.cos(ALPHA_C) * Math.sin(u) + Math.sin(ALPHA_C) * Math.cos(u) * Math.cos(v),
  );
  const d = Math.asin((Math.cos(u) * Math.sin(v)) / Math.cos(s));
  const theta = N * d;
  const r = (R_0 * Math.tan(Math.PI / 4 + PHI_P / 2) ** N) / Math.tan(s / 2 + Math.PI / 4) ** N;
  return { southing: r * Math.cos(theta), westing: r * Math.sin(theta) };
}

/** Southing and westing to geodetic position on Bessel 1841 (degrees). */
export function krovakInverse(southing: number, westing: number): { lat: number; lon: number } {
  const r = Math.hypot(southing, westing);
  const theta = Math.atan2(westing, southing);
  const d = theta / N;
  const s = 2 * (Math.atan((R_0 / r) ** (1 / N) * Math.tan(Math.PI / 4 + PHI_P / 2)) - Math.PI / 4);
  const u = Math.asin(
    Math.cos(ALPHA_C) * Math.sin(s) - Math.sin(ALPHA_C) * Math.cos(s) * Math.cos(d),
  );
  const v = Math.asin((Math.cos(s) * Math.sin(d)) / Math.cos(u));
  let phi = u;
  for (let i = 0; i < 10; i++) {
    phi =
      2 *
      (Math.atan(
        T_0 ** (-1 / B) *
          Math.tan(u / 2 + Math.PI / 4) ** (1 / B) *
          ((1 + e * Math.sin(phi)) / (1 - e * Math.sin(phi))) ** (e / 2),
      ) -
        Math.PI / 4);
  }
  const lambda = LAMBDA_0 - v / B;
  return { lat: phi / RAD, lon: lambda / RAD };
}

function toGeocentric(
  latDeg: number,
  lonDeg: number,
  ell: { a: number; f: number },
): [number, number, number] {
  const e2l = ell.f * (2 - ell.f);
  const phi = latDeg * RAD;
  const lambda = lonDeg * RAD;
  const nu = ell.a / Math.sqrt(1 - e2l * Math.sin(phi) ** 2);
  return [
    nu * Math.cos(phi) * Math.cos(lambda),
    nu * Math.cos(phi) * Math.sin(lambda),
    nu * (1 - e2l) * Math.sin(phi),
  ];
}

function toGeodetic(
  x: number,
  y: number,
  z: number,
  ell: { a: number; f: number },
): { lat: number; lon: number } {
  const e2l = ell.f * (2 - ell.f);
  const p = Math.hypot(x, y);
  let phi = Math.atan2(z, p * (1 - e2l));
  for (let i = 0; i < 8; i++) {
    const nu = ell.a / Math.sqrt(1 - e2l * Math.sin(phi) ** 2);
    phi = Math.atan2(z + e2l * nu * Math.sin(phi), p);
  }
  return { lat: phi / RAD, lon: Math.atan2(y, x) / RAD };
}

/** Position Vector transformation of EPSG:5514 to WGS 84. */
const PV = {
  tx: 570.8,
  ty: 85.7,
  tz: 462.8,
  rx: (4.998 / 3600) * RAD,
  ry: (1.587 / 3600) * RAD,
  rz: (5.261 / 3600) * RAD,
  s: 3.56e-6,
};

export function besselToWgs84(latDeg: number, lonDeg: number): { lat: number; lon: number } {
  const [x, y, z] = toGeocentric(latDeg, lonDeg, BESSEL);
  const x2 = PV.tx + (1 + PV.s) * (x - PV.rz * y + PV.ry * z);
  const y2 = PV.ty + (1 + PV.s) * (PV.rz * x + y - PV.rx * z);
  const z2 = PV.tz + (1 + PV.s) * (-PV.ry * x + PV.rx * y + z);
  return toGeodetic(x2, y2, z2, WGS84);
}

/** S-JTSK coordinates as RÚIAN gives them (X, Y, usually negative or positive, metres) to WGS 84 degrees. */
export function sjtskToWgs84(x: number, y: number): { lat: number; lon: number } {
  const bessel = krovakInverse(Math.abs(x), Math.abs(y));
  return besselToWgs84(bessel.lat, bessel.lon);
}
