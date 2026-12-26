// Low-precision sun and moon positions (standard astronomical formulas),
// good to well under a degree for the sun: plenty for drawing a sky.
const { PI, sin, cos, tan, asin, acos, atan2 } = Math;
const RAD = PI / 180;
const TILT = RAD * 23.4397;

const wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));
const equatorial = (l, b) => ({
  ra: atan2(sin(l) * cos(TILT) - tan(b) * sin(TILT), cos(l)),
  dec: asin(sin(b) * cos(TILT) + cos(b) * sin(TILT) * sin(l)),
});

function locate({ ra, dec }, days, lat, lon) {
  const phi = lat * RAD;
  const hourAngle = wrap(RAD * (280.16 + 360.9856235 * days) + lon * RAD - ra);
  const altitude = asin(sin(phi) * sin(dec) + cos(phi) * cos(dec) * cos(hourAngle));
  const halfArc = acos(Math.min(1, Math.max(-1, -tan(phi) * tan(dec))));
  return {
    altitude: altitude / RAD,
    peak: 90 - Math.abs(lat - dec / RAD),
    // -1 at rising, 0 at the highest point, 1 at setting
    progress: hourAngle / Math.max(halfArc, 0.4),
  };
}

export function skyAt(epoch, lat, lon) {
  const days = epoch / 86400 + 2440587.5 - 2451545;
  const m = RAD * (357.5291 + 0.98560028 * days);
  const sunLon = m + RAD * (1.9148 * sin(m) + 0.02 * sin(2 * m)) + RAD * 102.9372 + PI;
  const moonMean = RAD * (218.316 + 13.176396 * days);
  const moonLon = moonMean + RAD * 6.289 * sin(RAD * (134.963 + 13.064993 * days));
  const moonLat = RAD * 5.128 * sin(RAD * (93.272 + 13.22935 * days));
  return {
    sun: locate(equatorial(sunLon, 0), days, lat, lon),
    moon: locate(equatorial(moonLon, moonLat), days, lat, lon),
    phase: (((moonLon - sunLon) / (2 * PI)) % 1 + 1) % 1, // 0 new, 0.5 full
  };
}
