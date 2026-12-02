"use client";

import { useCallback, useEffect, useState } from "react";
import { GraficoPerdida, type SeriePerdida } from "@/components/graficos";
import { BotonCSV, Figura, Kpi, TituloPagina } from "@/components/ui";
import { api } from "@/lib/api";
import { C } from "@/lib/colores";
import { dec, fmt, pct } from "@/lib/formato";
import { useResultados } from "@/lib/resultados";
import type { ResultadoDescenso } from "@/lib/tipos";

const G_MIN = 0.001, G_MAX = 20;
const aPosicion = (g: number) => Math.round(((Math.log10(g) - Math.log10(G_MIN)) / (Math.log10(G_MAX) - Math.log10(G_MIN))) * 1000);
const aGamma = (pos: number) => Number((10 ** (Math.log10(G_MIN) + (pos / 1000) * (Math.log10(G_MAX) - Math.log10(G_MIN)))).toPrecision(2));

const PREAJUSTES = [
  { etiqueta: "γ = 0,01", gamma: 0.01, iteraciones: 300 },
  { etiqueta: "γ = 0,1", gamma: 0.1, iteraciones: 300 },
  { etiqueta: "γ = 1", gamma: 1, iteraciones: 300 },
  { etiqueta: "γ = 12", gamma: 12, iteraciones: 100 },
  { etiqueta: "γ = 20", gamma: 20, iteraciones: 60 },
];

const INFORME: Record<string, { color: string; texto: string }> = {
  "0.01": { color: C.gris, texto: "Informe: γ = 0,01" },
  "0.1": { color: C.ambar, texto: "Informe: γ = 0,1" },
  "1.0": { color: C.verde, texto: "Informe: γ = 1" },
};

const ESTADOS: Record<ResultadoDescenso["estado"], { color: "verde" | "rojo" | "tinta"; texto: (g: string) => string }> = {
  "convergió": { color: "verde", texto: (g) => `Con γ = ${g} el descenso llegó al mínimo: la pérdida dejó de bajar y los pesos coinciden con los de scikit-learn.` },
  "sigue bajando": { color: "tinta", texto: (g) => `La pérdida todavía baja: con γ = ${g} los pasos son pequeños y harían falta más iteraciones. Prueba subir γ o el número de iteraciones.` },
  "oscila": { color: "rojo", texto: (g) => `γ = ${g} es demasiado grande: cada paso se pasa del mínimo y la pérdida sube y baja entre iteraciones.` },
  "diverge": { color: "rojo", texto: (g) => `γ = ${g} es demasiado grande: los pasos saltan tan lejos que la pérdida termina más alta que al empezar.` },
};

const CODIGO = `w = np.zeros(7)                        # intercepto + 6 variables escaladas
for i in range(iteraciones):
    p = 1 / (1 + np.exp(-X @ w))           # sigmoide
    J = -np.mean(y*np.log(p) + (1-y)*np.log(1-p))
    w -= gamma * X.T @ (p - y) / m         # w ← w − γ·∇J(w)`;

export default function VistaEntrenar() {
  const { R } = useResultados();
  const [gamma, setGamma] = useState(1);
  const [iteraciones, setIteraciones] = useState(300);
  const [comparar, setComparar] = useState(true);
  const [resultado, setResultado] = useState<ResultadoDescenso | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string>();

  const valido = gamma > 0 && gamma <= G_MAX && Number.isInteger(iteraciones) && iteraciones >= 1 && iteraciones <= 2000;

  const entrenar = useCallback(async (g: number, it: number) => {
    setCargando(true);
    setError(undefined);
    try {
      setResultado(await api.descenso(g, it));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    entrenar(1, 300);
  }, [entrenar]);

  const series: SeriePerdida[] = [];
  if (comparar) {
    for (const [k, v] of Object.entries(R.gd)) {
      const xs = v.map((_, i) => (i === v.length - 1 ? 299 : i * 3));
      series.push({ nombre: INFORME[k]?.texto ?? k, color: INFORME[k]?.color ?? C.gris, valores: v, xs, discontinua: true });
    }
  }
  if (resultado) series.push({ nombre: "Esta corrida", color: C.azul, valores: resultado.perdidas, grueso: true });
  const maxX = Math.max(resultado ? resultado.iteraciones - 1 : 0, comparar ? 299 : 0, 1);
  const gTexto = resultado ? fmt(resultado.gamma, resultado.gamma < 0.1 ? 3 : resultado.gamma < 1 ? 2 : resultado.gamma % 1 ? 1 : 0) : "";

  return (
    <>
      <TituloPagina titulo="Entrenar con gradiente descendente" chip="Optimización">
        La API entrena en vivo la regresión logística del predictor: parte de w = 0 y repite w ← w − γ·∇J(w) con los {fmt(R.split[0])} pacientes de entrenamiento.
      </TituloPagina>

      <div className="panel-layout">
        <aside className="tarjeta panel">
          <h3>Parámetros del descenso</h3>
          <p className="nota" style={{ marginTop: -2 }}><span className="chip">Configuración</span>Tasa de aprendizaje e iteraciones.</p>
          <div className="preajustes" role="group" aria-label="Preajustes">
            {PREAJUSTES.map((p) => (
              <button key={p.etiqueta} type="button" className={gamma === p.gamma && iteraciones === p.iteraciones ? "activo" : undefined}
                onClick={() => { setGamma(p.gamma); setIteraciones(p.iteraciones); entrenar(p.gamma, p.iteraciones); }}>
                {p.etiqueta}
              </button>
            ))}
          </div>
          <label className="campo">
            <span className="campo-fila">Tasa de aprendizaje γ
              <input type="number" className="compacto" min={G_MIN} max={G_MAX} step="any" value={gamma}
                onChange={(e) => setGamma(Number(e.target.value))} aria-label="Tasa de aprendizaje" />
            </span>
            <input type="range" min={0} max={1000} value={aPosicion(Math.min(G_MAX, Math.max(G_MIN, gamma || G_MIN)))}
              onChange={(e) => setGamma(aGamma(Number(e.target.value)))} aria-label="Tasa de aprendizaje (escala logarítmica)" />
          </label>
          <p className="ayuda">Escala logarítmica de 0,001 a 20.</p>
          <label className="campo">
            <span className="campo-fila">Iteraciones
              <input type="number" className="compacto" min={1} max={2000} step={1} value={iteraciones}
                onChange={(e) => setIteraciones(Math.round(Number(e.target.value)))} aria-label="Iteraciones" />
            </span>
            <input type="range" min={10} max={2000} step={10} value={Math.min(2000, Math.max(10, iteraciones || 10))}
              onChange={(e) => setIteraciones(Number(e.target.value))} aria-label="Iteraciones (deslizador)" />
          </label>
          <label className="casilla">
            <input type="checkbox" checked={comparar} onChange={(e) => setComparar(e.target.checked)} />
            Comparar con las curvas del informe
          </label>
          {!valido && <p className="alerta error">Usa una γ entre 0,001 y 20 y entre 1 y 2000 iteraciones.</p>}
          <button type="button" className="btn primario ancho" disabled={cargando || !valido} onClick={() => entrenar(gamma, iteraciones)}>
            {cargando ? "Entrenando…" : "▶ Entrenar en la API"}
          </button>
          <details className="avanzado" style={{ marginTop: 14 }}>
            <summary>Ver el código que ejecuta la API</summary>
            <pre className="json" style={{ marginTop: 8 }}>{CODIGO}</pre>
          </details>
        </aside>

        <div className="columna">
          {error && (
            <div className="alerta error" role="alert">
              <p><strong>No se pudo entrenar.</strong> {error}</p>
              <p>El entrenamiento en vivo necesita el backend. Mientras tanto, el gráfico muestra las curvas guardadas del informe.</p>
            </div>
          )}
          <p className="nota" style={{ margin: 0 }}>
            {resultado
              ? `γ = ${gTexto} · ${fmt(resultado.iteraciones)} iteraciones · ${fmt(resultado.n_entrenamiento)} pacientes · 6 variables clínicas escaladas + intercepto`
              : "Esperando la respuesta de la API…"}
          </p>
          <div className={`kpis tres${cargando ? " cargando" : ""}`}>
            <Kpi etiqueta="Pérdida en la última iteración" valor={resultado ? dec(resultado.perdida_final, 4) : "–"} pie="J(w) inicial = 0,6931" />
            <Kpi etiqueta="Estado" valor={resultado ? resultado.estado : "–"} color={resultado ? ESTADOS[resultado.estado].color : undefined} pie="según la curva de pérdida" />
            <Kpi etiqueta="AUC en prueba" valor={resultado ? dec(resultado.auc_prueba) : "–"} pie={`scikit-learn: ${dec(R.lr.auc)}`} />
            <Kpi etiqueta="Exactitud en prueba" valor={resultado ? pct(resultado.exactitud_prueba) : "–"} pie="umbral 0,5" />
            <Kpi etiqueta="Diferencia con scikit-learn" valor={resultado ? dec(resultado.diferencia_maxima, 4) : "–"} pie="mayor diferencia entre pesos" />
            <Kpi etiqueta="Tiempo en la API" valor={resultado ? `${fmt(resultado.tiempo_ms, 0)} ms` : "–"} pie="solo el cálculo" color="tinta" />
          </div>

          <Figura titulo="Pérdida logarítmica J(w) por iteración" archivo="descenso_gradiente"
            pie={
              <div className="leyenda">
                {series.map((s) => (
                  <span key={s.nombre}><i style={{ background: s.color }} />{s.nombre}{s.nombre === "Esta corrida" ? ` (γ = ${gTexto})` : ""}</span>
                ))}
              </div>
            }>
            <GraficoPerdida series={series} maxX={maxX} />
          </Figura>

          {resultado && (
            <>
              <div className="tarjeta suave">
                <h3>Qué muestra esta corrida</h3>
                <p>{ESTADOS[resultado.estado].texto(gTexto)}</p>
                <p style={{ marginBottom: 0 }}>
                  Como se vio en clase, una tasa demasiado pequeña necesita muchas iteraciones, y una demasiado grande salta de un lado a
                  otro del mínimo. Como J(w) es convexa y las variables están escaladas, un rango amplio de γ (de 1 a 6) converge en pocas
                  iteraciones a los mismos pesos que scikit-learn. El peso más alto es el de la presión sistólica: es la variable que más mueve el riesgo.
                </p>
              </div>
              <div className="tarjeta">
                <div className="tarjeta-cabeza">
                  <h3>Pesos aprendidos</h3>
                  <BotonCSV archivo={`perdida_gamma_${resultado.gamma}`} encabezados={["iteracion", "perdida"]}
                    filas={resultado.perdidas.map((v, i) => [i + 1, v])} texto="CSV de la pérdida" />
                </div>
                <div className="tabla-envoltura">
                  <table>
                    <thead><tr><th>Parámetro</th><th className="num">Esta corrida</th><th className="num">scikit-learn</th><th className="num">Diferencia</th></tr></thead>
                    <tbody>
                      {resultado.variables.map((v, i) => (
                        <tr key={v}>
                          <td>{v}</td>
                          <td className="num">{dec(resultado.pesos[i])}</td>
                          <td className="num">{dec(resultado.pesos_sklearn[i])}</td>
                          <td className="num">{fmt(Math.abs(resultado.pesos[i] - resultado.pesos_sklearn[i]) < 5e-5 ? 0 : resultado.pesos[i] - resultado.pesos_sklearn[i], 4)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
