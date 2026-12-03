import { loadYmaps3 } from "@/lib/yandex/loader";
import type { Coords } from "@/types/api";

export interface AddressHit {
  name: string;
  description: string;
  lat: number;
  lon: number;
}

interface SearchFeature {
  properties?: { name?: string; description?: string };
  geometry?: { coordinates?: [number, number] };
}

/**
 * Поиск адреса средствами JavaScript API — работает с тем же ключом,
 * что и отображение карты. Возвращает null, если сервис поиска недоступен:
 * тогда вызывающий код обращается к серверному прокси /maps/geocode.
 */
export async function searchAddressViaJsApi(
  text: string,
  near?: Coords,
  limit = 5,
): Promise<AddressHit[] | null> {
  try {
    const ymaps3 = await loadYmaps3();
    if (typeof ymaps3.search !== "function") return null;

    const response: SearchFeature[] = await ymaps3.search({
      text,
      ...(near ? { center: [near.lon, near.lat], zoom: 12 } : {}),
      limit,
    });

    if (!Array.isArray(response)) return null;

    const items = response
      .filter((feature) => Array.isArray(feature.geometry?.coordinates))
      .map((feature) => {
        const [lon, lat] = feature.geometry!.coordinates!;
        return {
          name: feature.properties?.name ?? text,
          description: feature.properties?.description ?? "",
          lat,
          lon,
        };
      })
      .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lon));

    return items;
  } catch {
    return null;
  }
}
