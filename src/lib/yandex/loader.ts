/**
 * Загрузка JavaScript API Яндекс.Карт в браузере.
 * Ключ отображения карты публичный (NEXT_PUBLIC_...), но должен быть ограничен
 * списком доменов в кабинете разработчика.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Ymaps3 = any;

declare global {
  interface Window {
    ymaps3?: Ymaps3;
  }
}

const SCRIPT_ATTR = "data-runclub-ymaps3";

let loaderPromise: Promise<Ymaps3> | null = null;

export function yandexMapsKey(): string | null {
  const key = process.env.NEXT_PUBLIC_YANDEX_MAPS_JS_API_KEY;
  return key && key.trim() !== "" ? key : null;
}

export function loadYmaps3(): Promise<Ymaps3> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Карта доступна только в браузере"));
  }

  const apiKey = yandexMapsKey();
  if (!apiKey) {
    return Promise.reject(new Error("NO_API_KEY"));
  }

  if (loaderPromise) return loaderPromise;

  loaderPromise = new Promise<Ymaps3>((resolve, reject) => {
    const finish = async () => {
      const ymaps3 = window.ymaps3;
      if (!ymaps3) {
        loaderPromise = null;
        reject(new Error("Яндекс.Карты не инициализировались"));
        return;
      }
      try {
        await ymaps3.ready;
        resolve(ymaps3);
      } catch (error) {
        loaderPromise = null;
        reject(error instanceof Error ? error : new Error("ymaps3 ready failed"));
      }
    };

    const existing = document.querySelector<HTMLScriptElement>(
      `script[${SCRIPT_ATTR}]`,
    );

    if (existing) {
      if (window.ymaps3) {
        void finish();
      } else {
        existing.addEventListener("load", () => void finish());
        existing.addEventListener("error", () => {
          loaderPromise = null;
          reject(new Error("Не удалось загрузить Яндекс.Карты"));
        });
      }
      return;
    }

    const script = document.createElement("script");
    script.src = `https://api-maps.yandex.ru/v3/?apikey=${encodeURIComponent(apiKey)}&lang=ru_RU`;
    script.async = true;
    script.setAttribute(SCRIPT_ATTR, "true");
    script.addEventListener("load", () => void finish());
    script.addEventListener("error", () => {
      loaderPromise = null;
      reject(new Error("Не удалось загрузить Яндекс.Карты"));
    });
    document.head.appendChild(script);
  });

  return loaderPromise;
}
