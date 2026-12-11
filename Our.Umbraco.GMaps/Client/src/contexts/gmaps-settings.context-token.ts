import { UmbContextToken } from '@umbraco-cms/backoffice/context-api';
import type { GMapsSettingsContext } from './gmaps-settings.context.js';

export const GMAPS_SETTINGS_CONTEXT = new UmbContextToken<GMapsSettingsContext>(
  'GMapsSettingsContext',
);
