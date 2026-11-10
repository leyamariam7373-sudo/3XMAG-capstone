import TileLayer from 'ol/layer/Tile';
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

export function createTechnicalDarkTileLayer() {
  return new TileLayer({
    source: new XYZ({
      url: MAP_TILE_CONFIG.dark.url,
      attributions: MAP_TILE_CONFIG.dark.attributions,
      maxZoom: MAP_TILE_CONFIG.dark.maxZoom,
      crossOrigin: 'anonymous',
    }),
  });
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
