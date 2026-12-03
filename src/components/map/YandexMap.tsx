"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { loadYmaps3, yandexMapsKey, type Ymaps3 } from "@/lib/yandex/loader";
import type { Coords, Polyline } from "@/types/api";

export type MapMarkerKind = "me" | "runner" | "run" | "meet" | "point";

export interface MapMarker {
  id: string;
  lat: number;
  lon: number;
  kind?: MapMarkerKind;
  /** Короткая подпись внутри маркера (1–2 символа). */
  glyph?: string;
  /** Подпись под маркером. */
  label?: string;
  onSelect?: () => void;
}

export interface MapLine {
  id: string;
  coordinates: Polyline;
  color?: string;
  width?: number;
}

export interface YandexMapProps {
  center: Coords;
  zoom?: number;
  markers?: MapMarker[];
  lines?: MapLine[];
  onMapClick?: (coords: Coords) => void;
  className?: string;
  /** Пересчитывать центр при изменении пропса center. */
  followCenter?: boolean;
}

const DEFAULT_LINE_COLOR = "#7dd956";

function markerElement(marker: MapMarker): HTMLElement {
  const wrapper = document.createElement("div");
  wrapper.style.position = "relative";

  const dot = document.createElement("div");
  dot.className = `map-marker map-marker-${marker.kind ?? "point"}`;
  dot.textContent = marker.glyph ?? "";
  wrapper.appendChild(dot);

  if (marker.label) {
    const label = document.createElement("div");
    label.className = "map-marker-label";
    label.textContent = marker.label;
    wrapper.appendChild(label);
  }

  if (marker.onSelect) {
    dot.addEventListener("click", (event) => {
      event.stopPropagation();
      marker.onSelect?.();
    });
  }

  return wrapper;
}

export default function YandexMap({
  center,
  zoom = 12,
  markers = [],
  lines = [],
  onMapClick,
  className,
  followCenter = false,
}: YandexMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<{ map: Ymaps3; ymaps3: Ymaps3 } | null>(null);
  const childrenRef = useRef<Ymaps3[]>([]);
  const clickHandlerRef = useRef<YandexMapProps["onMapClick"]>(onMapClick);
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">(
    yandexMapsKey() ? "loading" : "fallback",
  );

  clickHandlerRef.current = onMapClick;

  // Создание карты — один раз на монтирование компонента.
  useEffect(() => {
    if (!yandexMapsKey()) {
      setStatus("fallback");
      return;
    }

    let disposed = false;

    loadYmaps3()
      .then((ymaps3) => {
        if (disposed || !containerRef.current) return;

        const map = new ymaps3.YMap(containerRef.current, {
          location: { center: [center.lon, center.lat], zoom },
        });
        map.addChild(new ymaps3.YMapDefaultSchemeLayer());
        map.addChild(new ymaps3.YMapDefaultFeaturesLayer());
        map.addChild(
          new ymaps3.YMapListener({
            layer: "any",
            onClick: (_object: unknown, event: { coordinates?: number[] }) => {
              const coordinates = event?.coordinates;
              if (!coordinates || !clickHandlerRef.current) return;
              clickHandlerRef.current({
                lat: coordinates[1],
                lon: coordinates[0],
              });
            },
          }),
        );

        mapRef.current = { map, ymaps3 };
        setStatus("ready");
      })
      .catch(() => {
        if (!disposed) setStatus("fallback");
      });

    return () => {
      disposed = true;
      childrenRef.current = [];
      if (mapRef.current) {
        mapRef.current.map.destroy();
        mapRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Перерисовка маркеров и линий при изменении данных.
  useEffect(() => {
    const instance = mapRef.current;
    if (status !== "ready" || !instance) return;

    const { map, ymaps3 } = instance;

    childrenRef.current.forEach((child) => {
      try {
        map.removeChild(child);
      } catch {
        // Дочерний объект мог быть удалён вместе с картой.
      }
    });
    childrenRef.current = [];

    lines.forEach((line) => {
      if (line.coordinates.length < 2) return;
      const feature = new ymaps3.YMapFeature({
        id: line.id,
        geometry: {
          type: "LineString",
          coordinates: line.coordinates.map(([lat, lon]) => [lon, lat]),
        },
        style: {
          stroke: [
            {
              color: line.color ?? DEFAULT_LINE_COLOR,
              width: line.width ?? 5,
            },
          ],
        },
      });
      map.addChild(feature);
      childrenRef.current.push(feature);
    });

    markers.forEach((marker) => {
      const element = new ymaps3.YMapMarker(
        { coordinates: [marker.lon, marker.lat] },
        markerElement(marker),
      );
      map.addChild(element);
      childrenRef.current.push(element);
    });
  }, [markers, lines, status]);

  // Слежение за центром (например, за собственной геопозицией в Live-режиме).
  useEffect(() => {
    if (status !== "ready" || !mapRef.current || !followCenter) return;
    mapRef.current.map.setLocation({
      center: [center.lon, center.lat],
      zoom,
      duration: 400,
    });
  }, [center.lat, center.lon, zoom, followCenter, status]);

  if (status === "fallback") {
    return (
      <FallbackMap
        center={center}
        markers={markers}
        lines={lines}
        onMapClick={onMapClick}
        className={className}
        hasKey={Boolean(yandexMapsKey())}
      />
    );
  }

  return (
    <div className={className ?? "h-full w-full"} style={{ position: "relative" }}>
      <div ref={containerRef} className="h-full w-full overflow-hidden rounded-2xl" />
      {status === "loading" && (
        <div className="absolute inset-0 grid place-items-center rounded-2xl bg-black/40 text-sm text-neutral-300">
          Загружаем Яндекс.Карты…
        </div>
      )}
    </div>
  );
}

/**
 * Схематичная карта на случай отсутствия ключа или недоступности API.
 * Сохраняет работоспособность построения маршрута и «Живого каравана».
 */
function FallbackMap({
  center,
  markers,
  lines,
  onMapClick,
  className,
  hasKey,
}: {
  center: Coords;
  markers: MapMarker[];
  lines: MapLine[];
  onMapClick?: (coords: Coords) => void;
  className?: string;
  hasKey: boolean;
}) {
  const bounds = useMemo(() => {
    const lats = [center.lat];
    const lons = [center.lon];
    markers.forEach((marker) => {
      lats.push(marker.lat);
      lons.push(marker.lon);
    });
    lines.forEach((line) =>
      line.coordinates.forEach(([lat, lon]) => {
        lats.push(lat);
        lons.push(lon);
      }),
    );

    const pad = 0.01;
    return {
      minLat: Math.min(...lats) - pad,
      maxLat: Math.max(...lats) + pad,
      minLon: Math.min(...lons) - pad,
      maxLon: Math.max(...lons) + pad,
    };
  }, [center, markers, lines]);

  const project = (lat: number, lon: number) => ({
    x: ((lon - bounds.minLon) / (bounds.maxLon - bounds.minLon)) * 100,
    y: ((bounds.maxLat - lat) / (bounds.maxLat - bounds.minLat)) * 100,
  });

  const unproject = (xPercent: number, yPercent: number): Coords => ({
    lat: bounds.maxLat - (yPercent / 100) * (bounds.maxLat - bounds.minLat),
    lon: bounds.minLon + (xPercent / 100) * (bounds.maxLon - bounds.minLon),
  });

  const colorOf = (kind?: MapMarkerKind) => {
    switch (kind) {
      case "me":
        return "#7dd956";
      case "runner":
        return "#f6c445";
      case "run":
        return "#4aa8ff";
      case "meet":
        return "#ff7a59";
      default:
        return "#ffffff";
    }
  };

  return (
    <div className={className ?? "h-full w-full"} style={{ position: "relative" }}>
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="h-full w-full overflow-hidden rounded-2xl border border-white/10 bg-[#0c1b14]"
        onClick={(event) => {
          if (!onMapClick) return;
          const rect = event.currentTarget.getBoundingClientRect();
          const xPercent = ((event.clientX - rect.left) / rect.width) * 100;
          const yPercent = ((event.clientY - rect.top) / rect.height) * 100;
          onMapClick(unproject(xPercent, yPercent));
        }}
      >
        <defs>
          <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
            <path
              d="M 10 0 L 0 0 0 10"
              fill="none"
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="0.3"
            />
          </pattern>
        </defs>
        <rect width="100" height="100" fill="url(#grid)" />

        {lines.map((line) => (
          <polyline
            key={line.id}
            fill="none"
            stroke={line.color ?? DEFAULT_LINE_COLOR}
            strokeWidth="1.2"
            strokeLinejoin="round"
            points={line.coordinates
              .map(([lat, lon]) => {
                const { x, y } = project(lat, lon);
                return `${x},${y}`;
              })
              .join(" ")}
          />
        ))}

        {markers.map((marker) => {
          const { x, y } = project(marker.lat, marker.lon);
          return (
            <g
              key={marker.id}
              onClick={(event) => {
                event.stopPropagation();
                marker.onSelect?.();
              }}
              style={{ cursor: marker.onSelect ? "pointer" : "default" }}
            >
              <circle
                cx={x}
                cy={y}
                r="1.6"
                fill={colorOf(marker.kind)}
                stroke="rgba(255,255,255,0.85)"
                strokeWidth="0.4"
              />
              {marker.label && (
                <text
                  x={x}
                  y={y - 2.6}
                  textAnchor="middle"
                  fontSize="2.4"
                  fill="#e8f2ec"
                >
                  {marker.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div className="absolute right-3 bottom-3 max-w-[70%] rounded-lg border border-amber-400/30 bg-black/70 px-3 py-1.5 text-[11px] leading-snug text-amber-200">
        {hasKey
          ? "Яндекс.Карты недоступны — включена схематичная карта"
          : "Схематичная карта: добавьте NEXT_PUBLIC_YANDEX_MAPS_JS_API_KEY в .env.local"}
      </div>
    </div>
  );
}
