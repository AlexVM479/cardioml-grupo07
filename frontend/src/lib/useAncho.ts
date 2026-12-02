"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

// Mide el ancho real del contenedor para dibujar los gráficos SVG a tamaño 1:1 (texto nítido y legible).
export function useAncho<T extends HTMLElement>(inicial = 600): [RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [ancho, setAncho] = useState(inicial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => {
      const w = Math.round(el.getBoundingClientRect().width);
      if (w > 0) setAncho(w);
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, ancho];
}

// Marcas "redondas" para un eje entre min y max
export function marcas(min: number, max: number, n = 4): { valores: number[]; decimales: number } {
  const bruto = (max - min) / n || 1;
  const magnitud = 10 ** Math.floor(Math.log10(bruto));
  const r = bruto / magnitud;
  const paso = (r >= 7.5 ? 10 : r >= 3.5 ? 5 : r >= 1.5 ? 2 : 1) * magnitud;
  const valores: number[] = [];
  for (let v = Math.ceil(min / paso - 1e-9) * paso; v <= max + paso * 1e-9; v += paso) valores.push(Number(v.toFixed(10)));
  return { valores, decimales: Math.max(0, -Math.floor(Math.log10(paso) + 1e-9)) };
}
