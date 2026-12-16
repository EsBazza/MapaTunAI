/**
 * A Mapbox static image framed on a set of points, plus where each point falls
 * on it, so the dots can be drawn as SVG on top (the static API's own markers
 * are pins, too big for 150 spots). Web Mercator with 512-pixel tiles, as Mapbox uses.
 */
export interface StaticMap {
  url: string;
  /** The same view on Mapbox's dark map, for dark mode. */
  darkUrl: string;
  width: number;
  height: number;
  dots: Array<[number, number]>;
}

const TILE = 512;
const toX = (lng: number) => (lng + 180) / 360;
const toY = (lat: number) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
};
const toLng = (x: number) => x * 360 - 180;
const toLat = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;

export function staticMap(points: Array<[number, number]>, token: string, width = 640, height = 400): StaticMap | null {
  if (!points.length || !token) return null;
  const xs = points.map(([lng]) => toX(lng));
  const ys = points.map(([, lat]) => toY(lat));
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // 12% margin on each side; one spot alone shows its town (zoom 11).
  const fit = (span: number, px: number) => (span > 0 ? Math.log2((px * 0.76) / (TILE * span)) : 11);
  const zoom = Math.round(Math.min(11, Math.max(4.6, Math.min(fit(maxX - minX, width), fit(maxY - minY, height)))) * 100) / 100;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const scale = TILE * 2 ** zoom;
  const dots = points.map(([lng, lat]): [number, number] => [
    Math.round(((toX(lng) - cx) * scale + width / 2) * 10) / 10,
    Math.round(((toY(lat) - cy) * scale + height / 2) * 10) / 10,
  ]);
  const center = `${toLng(cx).toFixed(4)},${toLat(cy).toFixed(4)},${zoom}`;
  const image = (style: string) =>
    `https://api.mapbox.com/styles/v1/mapbox/${style}/static/${center}/${width}x${height}@2x` +
    `?attribution=false&logo=false&access_token=${encodeURIComponent(token)}`;
  // darkUrl: shown in dark mode (the page hides one image; a hidden lazy image is never fetched).
  return { url: image('light-v11'), darkUrl: image('dark-v11'), width, height, dots };
}
