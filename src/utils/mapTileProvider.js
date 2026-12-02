import TileLayer from 'ol/layer/Tile';
import TileState from 'ol/TileState';
import XYZ from 'ol/source/XYZ';

/**
 * Official CARTO Basemaps API Key Integration
 * Authenticated tile service eliminating all watermarks across OpenLayers maps.
 */
export const CARTO_API_KEY = import.meta.env.VITE_CARTO_API_KEY || 'cb1_50g0_1_9f93af3b302bfdec0793c351';

export const MAP_TILE_CONFIG = {
  dark: {
    url: `https://basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}.png?key=${CARTO_API_KEY}`,
    attributions: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener noreferrer">CARTO</a>',
    maxZoom: 20,
  },
  light: {
    url: `https://basemaps.cartocdn.com/rastertiles/light_all/{z}/{x}/{y}.png?key=${CARTO_API_KEY}`,
    attributions: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener noreferrer">CARTO</a>',
    maxZoom: 20,
  },
  voyager: {
    url: `https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=${CARTO_API_KEY}`,
    attributions: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener noreferrer">CARTO</a>',
    maxZoom: 20,
  }
};

// ── the website's dark map ──────────────────────────────────────────────────
// CARTO's dark map comes as two sets of tiles, the land and water without names, and the names on their own. Each tile
// is repainted as it arrives. Pick the look with MAP_STYLE; change the colours of a look in MAP_LOOKS.
//   soft     dark grey land on near-black water
//   contrast lighter grey land on black water
//   outline  black land, edged with a thin light coastline
//   dots     land drawn as a field of small dots, like a dot-matrix display
export const MAP_STYLE = 'soft';

export const MAP_LOOKS = {
  soft: { water: [13, 13, 14], land: [36, 36, 38], border: [92, 92, 96], label: [186, 186, 190] },
  contrast: { water: [8, 8, 9], land: [62, 62, 66], border: [128, 128, 134], label: [236, 236, 240] },
  outline: { water: [8, 8, 9], land: [16, 16, 17], border: [96, 96, 102], coast: [176, 176, 182], label: [226, 226, 230] },
  dots: { water: [8, 8, 9], land: [8, 8, 9], dot: [150, 150, 156], border: [104, 104, 110], label: [236, 236, 240] },
};
const LOOK = MAP_LOOKS[MAP_STYLE] || MAP_LOOKS.soft;
export const MAP_COLORS = LOOK; // kept for anything that reads the colours

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const clamp = (v) => Math.max(0, Math.min(1, v));

/** Land and water tiles. In the originals land is neutral grey (14), water is blue-grey, and borders are lighter greys. */
function paintGround(d, width, scale) {
  const { water, land, border, coast, dot } = LOOK;
  const height = d.length / 4 / width;
  const wet = new Float32Array(d.length / 4); // how much of each pixel is water
  for (let p = 0; p < wet.length; p += 1) wet[p] = clamp((d[p * 4 + 2] - d[p * 4] - 2) / 14);
  const dry = (x, y) => x >= 0 && y >= 0 && x < width && y < height && wet[y * width + x] < 0.5;
  const cell = Math.max(3, Math.round(4 * scale)); // dots: spacing and size in tile pixels
  const radius = 1.15 * scale;
  for (let p = 0; p < wet.length; p += 1) {
    const i = p * 4;
    const x = p % width;
    const y = (p - x) / width;
    const line = clamp((d[i] - 14) / 80); // borders, roads and rivers are the lighter neutral greys
    let c;
    if (MAP_STYLE === 'dots') {
      const away = Math.hypot((x % cell) - (cell - 1) / 2, (y % cell) - (cell - 1) / 2);
      const spot = clamp(radius + 0.7 - away); // a soft-edged dot at the middle of each cell
      c = wet[p] > 0.5 ? water : mix(water, dot, spot * (1 - wet[p]));
      if (wet[p] <= 0.5 && line > 0.35) c = mix(c, border, line);
    } else if (MAP_STYLE === 'outline') {
      const shore = wet[p] >= 0.5 && (dry(x - 1, y) || dry(x + 1, y) || dry(x, y - 1) || dry(x, y + 1));
      c = wet[p] > 0 ? (shore ? mix(water, coast, 0.8) : mix(land, water, wet[p])) : mix(land, border, line);
    } else {
      c = wet[p] > 0 ? mix(land, water, wet[p]) : mix(land, border, line);
    }
    [d[i], d[i + 1], d[i + 2]] = c;
  }
}

/** Name tiles: grey lettering with a dark outline, lifted to a soft light grey. */
function paintNames(d) {
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const t = clamp(d[i] / 125);
    [d[i], d[i + 1], d[i + 2]] = mix(LOOK.water, LOOK.label, t);
  }
}

function repaintedTiles(style, paint, attributions) {
  const sharp = typeof window !== 'undefined' && window.devicePixelRatio > 1.2; // double-resolution tiles on sharp screens
  return new TileLayer({
    source: new XYZ({
      url: `https://basemaps.cartocdn.com/rastertiles/${style}/{z}/{x}/{y}${sharp ? '@2x' : ''}.png?key=${CARTO_API_KEY}`,
      attributions,
      maxZoom: MAP_TILE_CONFIG.dark.maxZoom,
      tilePixelRatio: sharp ? 2 : 1,
      crossOrigin: 'anonymous',
      tileLoadFunction: (tile, src) => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onerror = () => tile.setState(TileState.ERROR);
        image.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = image.width;
            canvas.height = image.height;
            const context = canvas.getContext('2d', { willReadFrequently: true });
            context.drawImage(image, 0, 0);
            const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
            paint(pixels.data, canvas.width, canvas.width / 256);
            context.putImageData(pixels, 0, 0);
            tile.setImage(canvas);
          } catch {
            tile.setImage(image); // if the browser will not let the tile be repainted, show it as it came
          }
        };
        image.src = src;
      },
    }),
  });
}

/** The layers of the dark map, bottom first: the ground, then the names. Pins go above both. */
export function createTechnicalDarkTileLayers() {
  const { attributions } = MAP_TILE_CONFIG.dark;
  return [repaintedTiles('dark_nolabels', paintGround, attributions), repaintedTiles('dark_only_labels', paintNames)];
}

export function createTechnicalLightTileLayer() {
  return new TileLayer({
    source: new XYZ({
      url: MAP_TILE_CONFIG.light.url,
      attributions: MAP_TILE_CONFIG.light.attributions,
      maxZoom: MAP_TILE_CONFIG.light.maxZoom,
      crossOrigin: 'anonymous',
    }),
  });
}

export function createTechnicalVoyagerTileLayer() {
  return new TileLayer({
    source: new XYZ({
      url: MAP_TILE_CONFIG.voyager.url,
      attributions: MAP_TILE_CONFIG.voyager.attributions,
      maxZoom: MAP_TILE_CONFIG.voyager.maxZoom,
      crossOrigin: 'anonymous',
    }),
  });
}
