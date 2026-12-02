"use client";

import type { ReactNode } from "react";
import { C, FUENTE } from "@/lib/colores";
import { dec, fmt } from "@/lib/formato";
import type { Modelo, Resultados } from "@/lib/tipos";
import { marcas, useAncho } from "@/lib/useAncho";

const T_EJE = { fill: C.tenue, fontSize: 12 } as const;

function Lienzo({ ancho, alto, etiqueta, children }: { ancho: number; alto: number; etiqueta: string; children: ReactNode }) {
  return (
    <svg className="grafico" viewBox={`0 0 ${ancho} ${alto}`} role="img" aria-label={etiqueta} fontFamily={FUENTE}>
      {children}
    </svg>
  );
}

// ---------- AUC en validación cruzada (barras horizontales con desviación estándar) ----------
export function GraficoCV({ modelos, final }: { modelos: Modelo[]; final: string }) {
  const [ref, W] = useAncho<HTMLDivElement>();
  const fila = 32, H = modelos.length * fila + 44;
  const izq = W < 440 ? 112 : Math.min(220, Math.max(140, W * 0.4)), der = 64;
  const lo = 0.77, hi = 0.81;
  const x = (v: number) => izq + ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * (W - izq - der);
  const { valores } = marcas(lo, hi, 4);
  return (
    <div ref={ref}>
      <Lienzo ancho={W} alto={H} etiqueta="AUC en validación cruzada de cada configuración">
        {valores.map((v) => (
          <g key={v}>
            <line x1={x(v)} x2={x(v)} y1={6} y2={H - 30} stroke={C.rejilla} />
            <text x={x(v)} y={H - 12} textAnchor="middle" {...T_EJE}>{fmt(v, 2)}</text>
          </g>
        ))}
        {modelos.map((m, i) => {
          const y = 10 + i * fila;
          const color = m.name === final ? C.azul : m.tuned ? C.azulMedio : C.gris;
          return (
            <g key={m.name}>
              <text x={izq - 8} y={y + 15} textAnchor="end" fontSize={12} fill={m.name === final ? C.tinta : C.texto} fontWeight={m.name === final ? 600 : 400}>
                {W < 440 ? m.name.replace("Random Forest", "RF").replace("Gradient Boosting", "GB").replace("Regresión logística", "Reg. logística") : m.name}
              </text>
              <rect x={izq} y={y + 3} width={Math.max(1, x(m.cv_auc) - izq)} height={18} rx={3} fill={color} />
              <line x1={x(m.cv_auc - m.cv_auc_sd)} x2={x(m.cv_auc + m.cv_auc_sd)} y1={y + 12} y2={y + 12} stroke={C.tinta} strokeWidth={1.4} />
              <line x1={x(m.cv_auc - m.cv_auc_sd)} x2={x(m.cv_auc - m.cv_auc_sd)} y1={y + 7} y2={y + 17} stroke={C.tinta} strokeWidth={1.4} />
              <line x1={x(m.cv_auc + m.cv_auc_sd)} x2={x(m.cv_auc + m.cv_auc_sd)} y1={y + 7} y2={y + 17} stroke={C.tinta} strokeWidth={1.4} />
              <text x={x(m.cv_auc + m.cv_auc_sd) + 6} y={y + 16} fontSize={12} fill={C.tinta} fontWeight={600}>{dec(m.cv_auc)}</text>
            </g>
          );
        })}
      </Lienzo>
    </div>
  );
}

// ---------- Curvas ROC ----------
export interface CurvaROC {
  nombre: string;
  color: string;
  puntos: [number, number][];
  grueso?: boolean;
}

export function GraficoROC({ curvas, punto, alto = 320 }: { curvas: CurvaROC[]; punto?: { x: number; y: number; texto: string }; alto?: number }) {
  const [ref, W] = useAncho<HTMLDivElement>();
  const H = alto, izq = 44, abajo = 40, arriba = 12, der = 12;
  const x = (v: number) => izq + v * (W - izq - der);
  const y = (v: number) => H - abajo - v * (H - abajo - arriba);
  return (
    <div ref={ref}>
      <Lienzo ancho={W} alto={H} etiqueta="Curvas ROC en el conjunto de prueba">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={y(0)} y2={y(1)} stroke={C.rejilla} />
            <line x1={x(0)} x2={x(1)} y1={y(t)} y2={y(t)} stroke={C.rejilla} />
            <text x={x(t)} y={H - abajo + 16} textAnchor="middle" {...T_EJE}>{fmt(t, t % 0.5 ? 2 : 1)}</text>
            <text x={izq - 6} y={y(t) + 4} textAnchor="end" {...T_EJE}>{fmt(t, t % 0.5 ? 2 : 1)}</text>
          </g>
        ))}
        <line x1={x(0)} y1={y(0)} x2={x(1)} y2={y(1)} stroke={C.tenue} strokeDasharray="4 4" />
        <text x={(W + izq) / 2} y={H - 6} textAnchor="middle" {...T_EJE}>1 − especificidad (tasa de falsos positivos)</text>
        <text x={izq + 6} y={arriba + 12} {...T_EJE}>Sensibilidad</text>
        {curvas.map((c) => (
          <polyline key={c.nombre} fill="none" stroke={c.color} strokeWidth={c.grueso ? 3 : 1.8} strokeLinejoin="round"
            points={c.puntos.map(([a, b]) => `${x(a).toFixed(1)},${y(b).toFixed(1)}`).join(" ")} />
        ))}
        {punto && (
          <g>
            <circle cx={x(punto.x)} cy={y(punto.y)} r={6} fill={C.rojo} stroke="#fff" strokeWidth={2} />
            <text x={x(punto.x) + 10} y={y(punto.y) + 16} fontSize={12} fontWeight={600} fill={C.rojo}>{punto.texto}</text>
          </g>
        )}
      </Lienzo>
    </div>
  );
}

// ---------- Simulated annealing ----------
export function GraficoSA({ sa }: { sa: Resultados["sa"] }) {
  const [ref, W] = useAncho<HTMLDivElement>();
  const H = 280, izq = 54, abajo = 34, arriba = 12, der = 14;
  const T = sa.trace;
  const todos = T.flatMap((t) => [t[1], t[2]]).concat(sa.start_auc, sa.default_auc);
  const min = Math.min(...todos), max = Math.max(...todos), pad = (max - min) * 0.08 || 0.001;
  const lo = min - pad, hi = max + pad;
  const x = (i: number) => izq + (i / T.length) * (W - izq - der);
  const y = (v: number) => H - abajo - ((v - lo) / (hi - lo)) * (H - abajo - arriba);
  const { valores, decimales } = marcas(lo, hi, 4);
  const actual: [number, number][] = [[0, sa.start_auc], ...T.map((t) => [t[0], t[2]] as [number, number])];
  const mejor: [number, number][] = [[0, sa.start_auc], ...T.map((t) => [t[0], t[3]] as [number, number])];
  const linea = (pts: [number, number][]) => pts.map(([i, v]) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  return (
    <div ref={ref}>
      <Lienzo ancho={W} alto={H} etiqueta="Evolución del simulated annealing">
        {valores.map((v) => (
          <g key={v}>
            <line x1={izq} x2={W - der} y1={y(v)} y2={y(v)} stroke={C.rejilla} />
            <text x={izq - 6} y={y(v) + 4} textAnchor="end" {...T_EJE}>{fmt(v, Math.max(3, decimales))}</text>
          </g>
        ))}
        {[0, 10, 20, 30, 40].filter((i) => i <= T.length).map((i) => (
          <text key={i} x={x(i)} y={H - 12} textAnchor="middle" {...T_EJE}>{i}</text>
        ))}
        <line x1={izq} x2={W - der} y1={y(sa.default_auc)} y2={y(sa.default_auc)} stroke={C.tenue} strokeDasharray="5 4" />
        <text x={izq + 8} y={y(sa.default_auc) + 16} {...T_EJE}>parámetros por defecto (AUC {dec(sa.default_auc, 4)})</text>
        <polyline fill="none" stroke={C.tinta} strokeWidth={1.5} points={linea(actual)} />
        <polyline fill="none" stroke={C.azul} strokeWidth={3} points={linea(mejor)} />
        {T.map((t) => (
          <circle key={t[0]} cx={x(t[0])} cy={y(t[1])} r={t[6] ? 5 : 3.5} fill={t[6] ? C.ambar : t[5] ? C.tinta : C.gris} />
        ))}
      </Lienzo>
    </div>
  );
}

// ---------- Curvas de pérdida del gradiente descendente ----------
export interface SeriePerdida {
  nombre: string;
  color: string;
  valores: number[];
  xs?: number[];
  grueso?: boolean;
  discontinua?: boolean;
}

export function GraficoPerdida({ series, maxX }: { series: SeriePerdida[]; maxX: number }) {
  const [ref, W] = useAncho<HTMLDivElement>();
  const H = 300, izq = 56, abajo = 38, arriba = 12, der = 16;
  const todos = series.flatMap((s) => s.valores).filter((v) => Number.isFinite(v));
  const min = todos.length ? Math.min(...todos) : 0.5, max = todos.length ? Math.max(...todos) : 0.7;
  const pad = (max - min) * 0.06 || 0.01;
  const lo = min - pad, hi = max + pad;
  const x = (i: number) => izq + (i / Math.max(1, maxX)) * (W - izq - der);
  const y = (v: number) => H - abajo - ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * (H - abajo - arriba);
  const ejeY = marcas(lo, hi, 4), ejeX = marcas(0, maxX, 4);
  return (
    <div ref={ref}>
      <Lienzo ancho={W} alto={H} etiqueta="Pérdida logarítmica por iteración">
        {ejeY.valores.map((v) => (
          <g key={v}>
            <line x1={izq} x2={W - der} y1={y(v)} y2={y(v)} stroke={C.rejilla} />
            <text x={izq - 6} y={y(v) + 4} textAnchor="end" {...T_EJE}>{fmt(v, Math.max(2, ejeY.decimales))}</text>
          </g>
        ))}
        {ejeX.valores.map((v) => (
          <text key={v} x={x(v)} y={H - 18} textAnchor="middle" {...T_EJE}>{fmt(v)}</text>
        ))}
        <text x={(W + izq) / 2} y={H - 3} textAnchor="middle" {...T_EJE}>iteración</text>
        <text x={izq + 6} y={arriba + 12} {...T_EJE}>J(w)</text>
        {series.map((s) => (
          <polyline key={s.nombre} fill="none" stroke={s.color} strokeWidth={s.grueso ? 3 : 2} strokeDasharray={s.discontinua ? "6 4" : undefined} strokeLinejoin="round"
            points={s.valores.map((v, i) => `${x(s.xs ? s.xs[i] : i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")} />
        ))}
      </Lienzo>
    </div>
  );
}

// ---------- Métricas del modelo final según el umbral ----------
export function GraficoMetricasUmbral({ filas, umbral, objetivo = 0.8 }: { filas: Resultados["thresholds"]; umbral: number; objetivo?: number }) {
  const [ref, W] = useAncho<HTMLDivElement>();
  const H = 280, izq = 44, abajo = 38, arriba = 14, der = 14;
  const lo = 0.05, hi = 0.95;
  const x = (t: number) => izq + ((t - lo) / (hi - lo)) * (W - izq - der);
  const y = (v: number) => H - abajo - v * (H - abajo - arriba);
  const serie = (f: (vn: number, fp: number, fn: number, vp: number) => number) =>
    filas.map(([t, vn, fp, fn, vp]) => `${x(t).toFixed(1)},${y(f(vn, fp, fn, vp)).toFixed(1)}`).join(" ");
  const lineas = [
    { nombre: "Sensibilidad", color: C.azul, f: (vn: number, fp: number, fn: number, vp: number) => vp / (vp + fn) },
    { nombre: "Especificidad", color: C.verde, f: (vn: number, fp: number) => vn / (vn + fp) },
    { nombre: "Precisión", color: C.ambar, f: (vn: number, fp: number, fn: number, vp: number) => (vp + fp ? vp / (vp + fp) : 1) },
  ];
  return (
    <div ref={ref}>
      <Lienzo ancho={W} alto={H} etiqueta="Sensibilidad, especificidad y precisión según el umbral">
        {[0, 0.25, 0.5, 0.75, 1].map((v) => (
          <g key={v}>
            <line x1={izq} x2={W - der} y1={y(v)} y2={y(v)} stroke={C.rejilla} />
            <text x={izq - 6} y={y(v) + 4} textAnchor="end" {...T_EJE}>{fmt(v * 100)}%</text>
          </g>
        ))}
        {[0.1, 0.3, 0.5, 0.7, 0.9].map((t) => (
          <text key={t} x={x(t)} y={H - 18} textAnchor="middle" {...T_EJE}>{fmt(t, 1)}</text>
        ))}
        <text x={(W + izq) / 2} y={H - 3} textAnchor="middle" {...T_EJE}>umbral de decisión</text>
        <line x1={izq} x2={W - der} y1={y(objetivo)} y2={y(objetivo)} stroke={C.azul} strokeDasharray="5 4" strokeOpacity={0.6} />
        <text x={W - der - 4} y={y(objetivo) + 15} textAnchor="end" fontSize={11} fill={C.azul}>criterio: sensibilidad ≥ 80 %</text>
        {lineas.map((l) => (
          <polyline key={l.nombre} fill="none" stroke={l.color} strokeWidth={2.4} points={serie(l.f)} />
        ))}
        <line x1={x(umbral)} x2={x(umbral)} y1={arriba} y2={H - abajo} stroke={C.tinta} strokeWidth={1.5} />
        <text x={x(umbral) + (umbral > 0.75 ? -6 : 6)} y={arriba + 12} textAnchor={umbral > 0.75 ? "end" : "start"} fontSize={12} fontWeight={600} fill={C.tinta}>
          umbral {fmt(umbral, 2)}
        </text>
      </Lienzo>
    </div>
  );
}

// ---------- Anexo: método del codo y silhouette ----------
export function GraficoCodo({ codo, silueta }: { codo: [number, number][]; silueta: [number, number][] }) {
  const [ref, W] = useAncho<HTMLDivElement>();
  const H = 280, izq = 20, abajo = 34, der = 20;
  const ancho = (W - izq - der) / codo.length;
  const xc = (k: number) => izq + (k - 0.5) * ancho;
  const maxI = codo[0][1];
  const yI = (v: number) => H - abajo - (v / maxI) * (H - abajo - 24);
  const maxS = Math.max(...silueta.map((s) => s[1]));
  const yS = (v: number) => H - abajo - (v / maxS) * (H - abajo - 56);
  const s3 = silueta.find((s) => s[0] === 3);
  return (
    <div ref={ref}>
      <Lienzo ancho={W} alto={H} etiqueta="Método del codo y coeficiente silhouette">
        <line x1={izq} x2={W - der} y1={H - abajo} y2={H - abajo} stroke={C.eje} />
        {codo.map(([k, v]) => (
          <g key={k}>
            <rect x={xc(k) - ancho * 0.32} y={yI(v)} width={ancho * 0.64} height={H - abajo - yI(v)} rx={3} fill={k === 3 ? C.azul : C.azulClaro} />
            <text x={xc(k)} y={H - 14} textAnchor="middle" {...T_EJE}>k={k}</text>
          </g>
        ))}
        <polyline fill="none" stroke={C.tinta} strokeWidth={2.2} points={silueta.map(([k, v]) => `${xc(k)},${yS(v)}`).join(" ")} />
        {silueta.map(([k, v]) => (
          <circle key={k} cx={xc(k)} cy={yS(v)} r={4} fill={C.tinta} />
        ))}
        {s3 && <text x={xc(3)} y={yS(s3[1]) - 10} textAnchor="middle" fontSize={12} fontWeight={600} fill={C.tinta}>{dec(s3[1], 3)}</text>}
      </Lienzo>
    </div>
  );
}

// ---------- Anexo: dispersión IMC frente a presión sistólica ----------
export function GraficoDispersion({ puntos, colores }: { puntos: [number, number, number][]; colores: string[] }) {
  const [ref, W] = useAncho<HTMLDivElement>();
  const H = 280, izq = 44, abajo = 38, arriba = 12, der = 12;
  const x = (v: number) => izq + ((v - 15) / (50 - 15)) * (W - izq - der);
  const y = (v: number) => H - abajo - ((v - 80) / (220 - 80)) * (H - abajo - arriba);
  return (
    <div ref={ref}>
      <Lienzo ancho={W} alto={H} etiqueta="Pacientes según IMC y presión sistólica, por grupo">
        {[20, 30, 40, 50].map((t) => (
          <text key={t} x={x(t)} y={H - 20} textAnchor="middle" {...T_EJE}>{t}</text>
        ))}
        {[100, 140, 180, 220].map((t) => (
          <g key={t}>
            <line x1={izq} x2={W - der} y1={y(t)} y2={y(t)} stroke={C.rejilla} />
            <text x={izq - 6} y={y(t) + 4} textAnchor="end" {...T_EJE}>{t}</text>
          </g>
        ))}
        <text x={(W + izq) / 2} y={H - 4} textAnchor="middle" {...T_EJE}>IMC</text>
        <text x={izq + 6} y={arriba + 12} {...T_EJE}>Sistólica (mmHg)</text>
        {puntos.filter(([a]) => a >= 15 && a <= 50).map(([a, b, c], i) => (
          <circle key={i} cx={x(a).toFixed(1)} cy={y(b).toFixed(1)} r={2.6} fill={colores[c]} fillOpacity={0.55} />
        ))}
      </Lienzo>
    </div>
  );
}
