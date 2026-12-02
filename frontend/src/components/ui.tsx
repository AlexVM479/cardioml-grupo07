"use client";

import { useRef, type ReactNode } from "react";
import { descargarCSV, descargarPNG } from "@/lib/descargas";
import { fmt } from "@/lib/formato";

export function TituloPagina({ titulo, chip, children }: { titulo: string; chip: string; children: ReactNode }) {
  return (
    <div className="titulo-pagina">
      <h1>{titulo}</h1>
      <p className="bajada">
        <span className="chip">{chip}</span>
        {children}
      </p>
    </div>
  );
}

export function Seccion({ id, kicker, titulo, intro, children }: { id?: string; kicker?: string; titulo: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section className="seccion" id={id}>
      {kicker && <p className="kicker">{kicker}</p>}
      <h2>{titulo}</h2>
      {intro && <div className="seccion-intro">{intro}</div>}
      {children}
    </section>
  );
}

export function Kpi({ etiqueta, valor, pie, color, grande }: { etiqueta: string; valor: ReactNode; pie?: ReactNode; color?: "rojo" | "verde" | "tinta"; grande?: boolean }) {
  return (
    <div className={`kpi${grande ? " grande" : ""}`}>
      <div className="etiqueta">{etiqueta}</div>
      <div className={`valor${color ? ` ${color}` : ""}`}>{valor}</div>
      {pie && <div className="pie-kpi">{pie}</div>}
    </div>
  );
}

// Barras horizontales: [etiqueta, valor (en la escala de max), texto opcional]
export function Barras({ filas, max = 100, color, anchoEtiqueta }: { filas: [string, number, string?][]; max?: number; color?: "rojo" | "verde" | "gris"; anchoEtiqueta?: number }) {
  const columnas = anchoEtiqueta ? { gridTemplateColumns: `${anchoEtiqueta}em minmax(0, 1fr) 4em` } : undefined;
  return (
    <div className="barras">
      {filas.map(([etiqueta, valor, texto]) => (
        <div className="barra" key={etiqueta} style={columnas}>
          <span>{etiqueta}</span>
          <div className="pista">
            <div className={`relleno${color ? ` ${color}` : ""}`} style={{ width: `${Math.max(0, Math.min(100, (valor / max) * 100))}%` }} />
          </div>
          <span className="v">{texto ?? `${fmt(valor, 1)} %`}</span>
        </div>
      ))}
    </div>
  );
}

// Tarjeta con un gráfico SVG y botón para descargarlo en PNG
export function Figura({ titulo, archivo, children, pie }: { titulo: string; archivo: string; children: ReactNode; pie?: ReactNode }) {
  const caja = useRef<HTMLDivElement>(null);
  const exportar = () => {
    const svg = caja.current?.querySelector("svg");
    if (svg) descargarPNG(svg as SVGSVGElement, `${archivo}.png`);
  };
  return (
    <figure className="figura" style={{ margin: 0 }}>
      <div className="figura-cabeza">
        <h3>{titulo}</h3>
        <button type="button" className="btn chico" onClick={exportar} title="Descargar el gráfico como imagen PNG">
          PNG
        </button>
      </div>
      <div ref={caja}>{children}</div>
      {pie}
    </figure>
  );
}

export function BotonCSV({ archivo, encabezados, filas, texto = "CSV" }: { archivo: string; encabezados: string[]; filas: (string | number)[][]; texto?: string }) {
  return (
    <button type="button" className="btn chico" onClick={() => descargarCSV(`${archivo}.csv`, encabezados, filas)} title="Descargar la tabla en formato CSV">
      {texto}
    </button>
  );
}
