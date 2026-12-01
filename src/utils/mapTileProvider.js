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
// is repainted as it arrives. Change these colours to restyle the map.
export const MAP_COLORS = {
  water: [13, 13, 14],
  land: [36, 36, 38],
  border: [92, 92, 96],
  label: [186, 186, 190],
};

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const clamp = (v) => Math.max(0, Math.min(1, v));

/** Land and water tiles. In the originals land is neutral grey (14), water is blue-grey, and borders are lighter greys. */
function paintGround(d) {
  const { water, land, border } = MAP_COLORS;
  for (let i = 0; i < d.length; i += 4) {
    const wet = clamp((d[i + 2] - d[i] - 2) / 14); // how much of this pixel is water: the coast blends smoothly
    const c = wet > 0 ? mix(land, water, wet) : mix(land, border, clamp((d[i] - 14) / 80));
    [d[i], d[i + 1], d[i + 2]] = c;
  }
}

/** Name tiles: grey lettering with a dark outline, lifted to a soft light grey. */
function paintNames(d) {
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const t = clamp(d[i] / 125);
    [d[i], d[i + 1], d[i + 2]] = mix(MAP_COLORS.water, MAP_COLORS.label, t);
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
            paint(pixels.data);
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
