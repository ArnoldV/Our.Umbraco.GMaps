import { UmbControllerBase } from '@umbraco-cms/backoffice/class-api';
import type { UmbPropertyValuePreset } from '@umbraco-cms/backoffice/property';
import type { UmbPropertyEditorConfig } from '@umbraco-cms/backoffice/property-editor';
import { GMAPS_SETTINGS_CONTEXT } from '../contexts/gmaps-settings.context-token.js';
import { DEFAULT_LOCATION } from '../types.js';
import type { Location, MapType, MultiMap } from '../types.js';
import { parseCoordinates } from '../core/coordinates.js';

/**
 * Seeds an empty multi-marker value so the map can open at the configured centre
 * before anything is placed. The centre comes from the datatype's "location",
 * then appsettings GoogleMaps/DefaultLocation, then {@link DEFAULT_LOCATION}.
 */
export class GMapsMultiMarkerValuePreset
  extends UmbControllerBase
  implements UmbPropertyValuePreset<MultiMap, UmbPropertyEditorConfig>
{
  async processValue(
    value: MultiMap | undefined,
    config: UmbPropertyEditorConfig,
  ): Promise<MultiMap> {
    if (value !== undefined) return value;

    let coordinates: Location | undefined = parseCoordinates(
      config.find((x) => x.alias === 'location')?.value?.toString(),
    );
    if (!coordinates) {
      const context = await this.getContext(GMAPS_SETTINGS_CONTEXT);
      const settings = await context?.getSettings();
      coordinates =
        parseCoordinates(settings?.defaultLocation ?? undefined) ?? DEFAULT_LOCATION;
    }

    return {
      markers: [],
      mapconfig: {
        zoom: Number(config.find((x) => x.alias === 'zoom')?.value) || 12,
        maptype: (config.find((x) => x.alias === 'maptype')?.value as MapType) || 'roadmap',
        centerCoordinates: coordinates,
      },
    };
  }
}

export { GMapsMultiMarkerValuePreset as api };
