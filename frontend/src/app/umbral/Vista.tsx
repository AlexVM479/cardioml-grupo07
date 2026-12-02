"use client";

import { useEffect, useRef, useState } from "react";
import { GraficoMetricasUmbral, GraficoROC } from "@/components/graficos";
import { BotonCSV, Figura, Kpi, TituloPagina } from "@/components/ui";
import { api } from "@/lib/api";
import { C } from "@/lib/colores";
import { dec, fmt, pct } from "@/lib/formato";
import { derivados, useResultados } from "@/lib/resultados";
import type { EvaluacionUmbral, Resultados } from "@/lib/tipos";

// Respaldo sin backend: la fila más cercana de la tabla de umbrales guardada en resultados.json
function evaluarLocal(R: Resultados, t: number): EvaluacionUmbral {
  const fila = R.thresholds.reduce((a, b) => (Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a));
  const [u, vn, fp, fn, vp] = fila;
  const sens = vp / (vp + fn), esp = vn / (vn + fp), prec = vp + fp ? vp / (vp + fp) : 0;
  return {
    umbral: u, vp, fp, fn, vn,
    sensibilidad: sens, especificidad: esp, precision: prec,
    exactitud: (vp + vn) / (vp + vn + fp + fn), f1: prec + sens ? (2 * prec * sens) / (prec + sens) : 0,
    tasa_falsos_positivos: 1 - esp, cumple_criterio: sens >= 0.8, n_prueba: vp + vn + fp + fn, modelo: R.final,
  };
}

export default function VistaUmbral() {
  const { R } = useResultados();
  const { final } = derivados(R);
  const [umbral, setUmbral] = useState(R.th_rec80);
  const [ev, setEv] = useState<EvaluacionUmbral>(() => evaluarLocal(R, R.th_rec80));
  const [fuente, setFuente] = useState<"api" | "local">("local");
  const [error, setError] = useState<string>();
  const pedido = useRef(0);

  useEffect(() => {
    const id = ++pedido.current;
    const t = setTimeout(async () => {
      try {
        const r = await api.umbral(umbral);
        if (id === pedido.current) { setEv(r); setFuente("api"); setError(undefined); }
      } catch (e) {
        if (id === pedido.current) { setEv(evaluarLocal(R, umbral)); setFuente("local"); setError(e instanceof Error ? e.message : String(e)); }
      }
    }, 120);
    return () => clearTimeout(t);
  }, [umbral, R]);

  const f50 = evaluarLocal(R, 0.5), f37 = evaluarLocal(R, R.th_rec80);
  const preajustes = [
    { valor: 0.5, texto: "0,50 · estándar" },
    { valor: R.th_rec80, texto: `${fmt(R.th_rec80, 2)} · criterio de éxito` },
    { valor: R.th_f2, texto: `${fmt(R.th_f2, 2)} · máximo F2` },
  ];
  const filasCSV = R.thresholds.map(([t, vn, fp, fn, vp]) => [t, vn, fp, fn, vp, vp / (vp + fn), vn / (vn + fp), vp + fp ? vp / (vp + fp) : 0]);

  return (
    <>
      <TituloPagina titulo="Modelo final y umbral de decisión" chip="Evaluación">
        {final.name} estima una probabilidad; el umbral decide desde qué valor se considera «enfermo». La API evalúa el conjunto de prueba ({fmt(R.split[1])} pacientes) con el umbral que elijas.
      </TituloPagina>

      <div className="panel-layout">
        <aside className="tarjeta panel">
          <h3>Umbral de decisión</h3>
          <p className="nota" style={{ marginTop: -2 }}><span className="chip">Regla</span>Enfermo si P(y = 1 | X) ≥ umbral.</p>
          <div className="preajustes" role="group" aria-label="Umbrales de referencia">
            {preajustes.map((p) => (
              <button key={p.valor} type="button" className={Math.abs(umbral - p.valor) < 1e-9 ? "activo" : undefined} onClick={() => setUmbral(p.valor)}>
                {p.texto}
              </button>
            ))}
          </div>
          <label className="campo">
            <span className="campo-fila">Umbral
              <input type="number" className="compacto" min={0.05} max={0.95} step={0.01} value={umbral}
                onChange={(e) => { const v = Number(e.target.value); if (v >= 0 && v <= 1) setUmbral(v); }} aria-label="Umbral" />
            </span>
            <input type="range" min={0.05} max={0.95} step={0.01} value={umbral} onChange={(e) => setUmbral(Number(e.target.value))} aria-label="Umbral (deslizador)" />
          </label>
          <p className="ayuda">Bajar el umbral detecta más enfermos (sube la sensibilidad) a cambio de más falsos positivos.</p>
          <div className={`alerta ${ev.cumple_criterio ? "ok" : "error"}`} role="status">
            <p><strong>{ev.cumple_criterio ? "Cumple el criterio de éxito" : "No cumple el criterio de éxito"}</strong></p>
            <p>Sensibilidad de {pct(ev.sensibilidad, 1)} {ev.cumple_criterio ? "≥" : "<"} 80 %.</p>
          </div>
          <p className="nota" style={{ marginTop: 10, marginBottom: 0 }}>
            {fuente === "api" ? "Calculado por la API con las probabilidades del conjunto de prueba." : "Sin conexión con la API: se usa la tabla guardada (umbrales de 0,01 en 0,01)."}
          </p>
        </aside>

        <div className="columna">
          {error && fuente === "local" && <div className="alerta info">{error} Se muestran los valores guardados.</div>}
          <div className="g2">
            <div className="tarjeta">
              <h3>Matriz de confusión con umbral {fmt(ev.umbral, 2)}</h3>
              <div className="matriz">
                <div /><div className="cab">Predice sano</div><div className="cab">Predice enfermo</div>
                <div className="cab">Realmente sano</div>
                <div className="bien"><strong>{fmt(ev.vn)}</strong>VN</div>
                <div className="mal"><strong>{fmt(ev.fp)}</strong>FP</div>
                <div className="cab">Realmente enfermo</div>
                <div className="mal"><strong>{fmt(ev.fn)}</strong>FN</div>
                <div className="bien"><strong>{fmt(ev.vp)}</strong>VP</div>
              </div>
            </div>
            <div className="kpis" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
              <Kpi etiqueta="Sensibilidad" valor={pct(ev.sensibilidad, 1)} color={ev.cumple_criterio ? "verde" : "rojo"} pie="enfermos detectados" />
              <Kpi etiqueta="Especificidad" valor={pct(ev.especificidad, 1)} pie="sanos reconocidos" />
              <Kpi etiqueta="Precisión" valor={pct(ev.precision, 1)} pie="aciertos entre los «enfermos»" />
              <Kpi etiqueta="Exactitud" valor={pct(ev.exactitud, 1)} pie={`F1 = ${pct(ev.f1, 1)}`} />
            </div>
          </div>

          <div className="g2">
            <Figura titulo="Métricas según el umbral" archivo="metricas_umbral"
              pie={
                <div className="leyenda">
                  <span><i style={{ background: C.azul }} />Sensibilidad</span>
                  <span><i style={{ background: C.verde }} />Especificidad</span>
                  <span><i style={{ background: C.ambar }} />Precisión</span>
                </div>
              }>
              <GraficoMetricasUmbral filas={R.thresholds} umbral={ev.umbral} />
            </Figura>
            <Figura titulo="Dónde cae el umbral en la curva ROC" archivo="roc_umbral"
              pie={<p className="nota">Curva ROC de {final.name} (AUC {dec(final.auc)}). Cada umbral es un punto de la curva.</p>}>
              <GraficoROC curvas={[{ nombre: final.name, color: C.azul, puntos: final.roc, grueso: true }]}
                punto={{ x: ev.tasa_falsos_positivos, y: ev.sensibilidad, texto: `umbral ${fmt(ev.umbral, 2)}` }} alto={280} />
            </Figura>
          </div>

          <div className="tarjeta suave">
            <div className="tarjeta-cabeza">
              <h3>Por qué elegimos {fmt(R.th_rec80, 2)}</h3>
              <BotonCSV archivo="umbrales_modelo_final" encabezados={["umbral", "vn", "fp", "fn", "vp", "sensibilidad", "especificidad", "precision"]} filas={filasCSV} texto="CSV de umbrales" />
            </div>
            <p>
              Con el umbral estándar de 0,5 se escapan {fmt(f50.fn)} enfermos (falsos negativos) y la sensibilidad es de {pct(f50.sensibilidad, 1)}:
              no cumple el criterio. {fmt(R.th_rec80, 2)} es el umbral más alto que llega al 80 %: los falsos negativos bajan a {fmt(f37.fn)}{" "}
              ({fmt(f50.fn - f37.fn)} enfermos más detectados), a cambio de pasar de {fmt(f50.fp)} a {fmt(f37.fp)} falsos positivos.
            </p>
            <p style={{ marginBottom: 0 }}>
              En un cribado médico, enviar a una persona sana a un control extra cuesta mucho menos que no detectar a una persona enferma.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
