"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import type { GlobeMethods } from "react-globe.gl";

const Globe = dynamic(() => import("react-globe.gl"), {
  ssr: false,
  loading: () => <div className="globe-loading" role="status">جارٍ تحميل الأرض…</div>,
});

type SolarPosition = {
  latitude: number;
  longitude: number;
  sunsetLongitude: number;
  sunriseLongitude: number;
};

function wrapLongitude(longitude: number) {
  return ((longitude + 180) % 360 + 360) % 360 - 180;
}

function getSolarPosition(date: Date): SolarPosition {
  const yearStart = Date.UTC(date.getUTCFullYear(), 0, 0);
  const dayOfYear = Math.floor((date.getTime() - yearStart) / 86_400_000);
  const utcHour = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  const gamma = (2 * Math.PI / 365) * (dayOfYear - 1 + (utcHour - 12) / 24);
  const equationOfTime = 229.18 * (0.000075 + 0.001868 * Math.cos(gamma) - 0.032077 * Math.sin(gamma) - 0.014615 * Math.cos(2 * gamma) - 0.040849 * Math.sin(2 * gamma));
  const declination = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma) - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma) - 0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma);
  const utcMinutes = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60;
  const longitude = wrapLongitude(180 - (utcMinutes + equationOfTime) / 4);

  return {
    latitude: declination * 180 / Math.PI,
    longitude,
    sunsetLongitude: wrapLongitude(longitude + 90),
    sunriseLongitude: wrapLongitude(longitude - 90),
  };
}

function getNightHemisphere(latitude: number, longitude: number) {
  const radians = Math.PI / 180;
  const sunLat = latitude * radians;
  const sunLng = longitude * radians;
  const sun = [Math.cos(sunLat) * Math.cos(sunLng), Math.cos(sunLat) * Math.sin(sunLng), Math.sin(sunLat)];
  const center = sun.map((value) => -value);
  const axis = Math.abs(center[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const cross = (left: number[], right: number[]) => [
    left[1] * right[2] - left[2] * right[1],
    left[2] * right[0] - left[0] * right[2],
    left[0] * right[1] - left[1] * right[0],
  ];
  const normalize = (vector: number[]) => {
    const length = Math.hypot(...vector);
    return vector.map((value) => value / length);
  };
  const basisA = normalize(cross(center, axis));
  const basisB = cross(center, basisA);
  const ring: [number, number][] = [[Math.atan2(center[1], center[0]) / radians, Math.asin(center[2]) / radians]];

  for (let index = 0; index <= 180; index += 1) {
    const angle = index * 2 * Math.PI / 180;
    const point = basisA.map((value, axisIndex) => value * Math.cos(angle) + basisB[axisIndex] * Math.sin(angle));
    ring.push([Math.atan2(point[1], point[0]) / radians, Math.asin(point[2]) / radians]);
  }

  ring.push(ring[1]);
  return [{ geometry: { type: "Polygon", coordinates: [ring] } }];
}

export default function EarthConsole() {
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const [now, setNow] = useState<Date | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [globeSize, setGlobeSize] = useState(440);
  const utcMinute = Math.floor((now?.getTime() ?? 0) / 60_000);
  const solar = useMemo(() => getSolarPosition(new Date(utcMinute * 60_000)), [utcMinute]);
  const nightSide = useMemo(() => getNightHemisphere(solar.latitude, solar.longitude), [solar]);
  const timeZone = now ? Intl.DateTimeFormat().resolvedOptions().timeZone : "—";
  const localTime = now ? new Intl.DateTimeFormat("ar", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(now) : "—:—:—";
  const timeZoneName = now ? new Intl.DateTimeFormat("ar", { timeZoneName: "short" }).formatToParts(now).find((part) => part.type === "timeZoneName")?.value ?? timeZone : "—";
  const localDate = now ? new Intl.DateTimeFormat("ar", { weekday: "long", day: "numeric", month: "long" }).format(now) : "—";

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    const resize = () => setGlobeSize(Math.min(520, Math.max(260, window.innerWidth - 64)));
    const resizeFrame = window.requestAnimationFrame(resize);
    window.addEventListener("resize", resize, { passive: true });
    return () => {
      window.clearInterval(timer);
      window.cancelAnimationFrame(resizeFrame);
      window.removeEventListener("resize", resize);
    };
  }, []);

  useEffect(() => {
    const controls = globeRef.current?.controls();
    if (controls) {
      controls.autoRotate = isPlaying;
      controls.autoRotateSpeed = 0.0007;
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
    }
  }, [isPlaying]);

  const points = useMemo(() => [
    { lat: 0, lng: solar.sunsetLongitude, label: "الغروب · خط الاستواء" },
    { lat: 0, lng: solar.sunriseLongitude, label: "الشروق · خط الاستواء" },
  ], [solar]);

  return (
    <main className="earth-shell" dir="rtl">
      <header className="topbar">
        <a className="brand" href="#earth" aria-label="مدار، إلى الكرة الأرضية">
          <span className="brand-mark" aria-hidden="true"><span /></span>
          <span className="brand-name">مَدار</span>
        </a>
        <div className="topbar-center">
          <span className="live-dot" aria-hidden="true" />
          <span>الشمس الآن</span>
          <span className="topbar-separator" aria-hidden="true">/</span>
          <span className="timezone-label" dir="ltr">{timeZoneName}</span>
        </div>
        <button
          className="play-toggle"
          type="button"
          onClick={() => setIsPlaying((playing) => !playing)}
          aria-label={isPlaying ? "إيقاف دوران الكرة الأرضية" : "تشغيل دوران الكرة الأرضية"}
          aria-pressed={isPlaying}
        >
          <span className="play-glyph" aria-hidden="true">{isPlaying ? "Ⅱ" : "▶"}</span>
          <span>{isPlaying ? "إيقاف" : "تشغيل"}</span>
        </button>
      </header>

      <section className="hero" id="earth" aria-label="مشهد الأرض والشمس">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-line" /> رصد مباشر <span className="eyebrow-dot" /></p>
          <h1>الأرض، <span>كما هي الآن.</span></h1>
          <p className="hero-description">خطّ الضوء يتبدّل مع الشمس، والوقت يتبع جهازك مباشرة.</p>
        </div>

        <div className="globe-stage" aria-label="كرة أرضية ثلاثية الأبعاد تبيّن مناطق الليل والنهار">
          <div className="orbit orbit-one" aria-hidden="true" />
          <div className="orbit orbit-two" aria-hidden="true" />
          <Globe
            ref={globeRef}
            width={globeSize}
            height={globeSize}
            backgroundColor="rgba(0,0,0,0)"
            globeImageUrl="https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg"
            showAtmosphere
            atmosphereColor="#55b8d5"
            atmosphereAltitude={0.12}
            showGraticules
            polygonsData={nightSide}
            polygonCapColor={() => "rgba(4, 13, 25, 0.74)"}
            polygonSideColor={() => "rgba(4, 13, 25, 0.08)"}
            polygonStrokeColor={() => "rgba(129, 204, 221, 0.74)"}
            polygonAltitude={0.006}
            pointsData={points}
            pointLat="lat"
            pointLng="lng"
            pointAltitude={0.012}
            pointRadius={(point: object) => ("label" in point && String(point.label).startsWith("الغروب") ? 0.38 : 0.19)}
            pointColor={(point: object) => ("label" in point && String(point.label).startsWith("الغروب") ? "#ffc879" : "#78cde0")}
            pointLabel="label"
            pointResolution={12}
            enablePointerInteraction
            onGlobeReady={() => {
              if (globeRef.current) {
                globeRef.current.pointOfView({ lat: 17, lng: 12, altitude: 2.25 }, 800);
                globeRef.current.controls().autoRotate = isPlaying;
                globeRef.current.controls().autoRotateSpeed = 0.0007;
                globeRef.current.controls().enableDamping = true;
                globeRef.current.controls().dampingFactor = 0.08;
              }
            }}
          />
          <div className="sun-callout" aria-hidden="true">
            <span className="sun-callout-dot" />
            <span>الغروب</span>
            <span className="sun-callout-rule" />
          </div>
          <p className="globe-caption">الجانب المضيء نهار <span>·</span> الجانب المعتم ليل</p>
        </div>

        <aside className="time-panel" aria-label="الوقت المحلي وموقع الشمس">
          <div className="panel-heading">
            <span className="panel-kicker">توقيت جهازك</span>
            <span className="live-badge"><span /> مباشر</span>
          </div>
          <p className="clock" dir="ltr" aria-live="off">{localTime}</p>
          <p className="date-line">{localDate}</p>
          <div className="panel-divider" />
          <div className="solar-row">
            <span className="solar-icon" aria-hidden="true">◒</span>
            <div>
              <p className="solar-label">نقطة الغروب</p>
              <p className="solar-coordinates" dir="ltr">0° · {Math.abs(solar.sunsetLongitude).toFixed(1)}° {solar.sunsetLongitude < 0 ? "W" : "E"}</p>
            </div>
            <span className="sunset-indicator" aria-label="موقع الغروب مميز على الكرة الأرضية" />
          </div>
        </aside>

        <div className="legend" aria-label="مفتاح الإضاءة">
          <span className="legend-day"><i /> نهار</span>
          <span className="legend-night"><i /> ليل</span>
          <span className="legend-sunset"><i /> غروب</span>
        </div>
      </section>

      <footer className="footer-bar">
        <span className="footer-note">دوران بطيء متزامن مع اليوم الأرضي</span>
        <span className="footer-coordinate" dir="ltr">UTC {now ? now.toISOString().slice(11, 19) : "—"}</span>
        <span className="footer-note footer-zone" dir="ltr">{timeZone}</span>
      </footer>
    </main>
  );
}
