import type { UmbControllerHost } from "@umbraco-cms/backoffice/controller-api";
import { UmbContextBase } from "@umbraco-cms/backoffice/class-api";
import { GMapsSettingsRepository } from "../repository/settings.repository.js";
import { GMAPS_SETTINGS_CONTEXT } from "./gmaps-settings.context-token.js";
import type { GoogleMaps } from "../api/types.gen.js";

/**
 * The site-wide GoogleMaps settings from appsettings, which a datatype's own
 * configuration overrides. Narrowed to the one call the editors make, so an
 * editor can be handed a stand-in and tested without a server.
 */
export interface SiteSettingsSource {
  getSettings(): Promise<GoogleMaps | undefined>;
}

export class GMapsSettingsContext extends UmbContextBase implements SiteSettingsSource {
  
  #repository: GMapsSettingsRepository;
  // The in-flight (or settled) request, so callers that arrive while it is
  // pending share it instead of each sending their own.
  #settingsPromise?: Promise<GoogleMaps | undefined>;

  constructor(host: UmbControllerHost) {
    super(host, GMAPS_SETTINGS_CONTEXT);
    this.#repository = new GMapsSettingsRepository(host);
  }

  getSettings(): Promise<GoogleMaps | undefined> {
    this.#settingsPromise ??= this.#fetchSettings();
    return this.#settingsPromise;
  }

  async refreshSettings(): Promise<GoogleMaps | undefined> {
    this.#settingsPromise = undefined;
    return this.getSettings();
  }

  async #fetchSettings(): Promise<GoogleMaps | undefined> {
    const { data } = await this.#repository.settings();
    // A failed request is not cached, so the next call retries.
    if (!data) this.#settingsPromise = undefined;
    return data;
  }
}

export default GMapsSettingsContext;