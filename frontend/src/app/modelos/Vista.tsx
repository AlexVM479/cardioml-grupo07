"use client";

import Link from "next/link";
import { GraficoCodo, GraficoCV, GraficoDispersion, GraficoROC, GraficoSA } from "@/components/graficos";
import { Barras, BotonCSV, Figura, Seccion, TituloPagina } from "@/components/ui";
import { C } from "@/lib/colores";
import { dec, fmt, NOMBRES, pct } from "@/lib/formato";
import { derivados, useResultados } from "@/lib/resultados";

const DESCRIPCIONES: Record<string, string> = {
  "Regresión logística": "Modelo lineal que estima una probabilidad con la función sigmoide. Interpretable: cada coeficiente indica cuánto pesa una variable.",
  "KNN (k=25)": "Clasifica a un paciente según la mayoría de sus 25 vecinos más parecidos. No paramétrico y sensible a la escala.",
  "SVM lineal": "Busca el hiperplano que separa las clases con el mayor margen. Se calibró con CalibratedClassifierCV para obtener probabilidades.",
  "Árbol de decisión": "Reglas del tipo «¿sistólica > 129?». Limitado a una profundidad de 6 para evitar el sobreajuste.",
  "Random Forest": "Ensamble de 200 árboles entrenados con muestras distintas que votan. Robusto ante el ruido y los valores atípicos.",
  "Gradient Boosting": "Árboles en secuencia: cada uno corrige los errores del anterior (HistGradientBoosting de scikit-learn).",
};

const METRICAS: [string, string, string][] = [
  ["Exactitud (accuracy)", "(VP + VN) / total", "Proporción total de aciertos. Válida aquí porque las clases están balanceadas."],
  ["Precisión", "VP / (VP + FP)", "De los que el modelo llama enfermos, cuántos lo son."],
  ["Sensibilidad (recall)", "VP / (VP + FN)", "De los enfermos reales, cuántos detecta. Es el criterio de éxito."],
  ["Especificidad", "VN / (VN + FP)", "De los sanos reales, cuántos reconoce como sanos."],
  ["F1", "2 · P · S / (P + S)", "Media armónica de precisión y sensibilidad."],
  ["AUC-ROC", "Área bajo la curva ROC", "Capacidad de ordenar enfermos por encima de sanos sin depender del umbral. 0,5 = azar; 1 = perfecto."],
];

const COLORES_GRUPOS = [C.verde, C.ambar, C.rojo];
const NOMBRES_GRUPOS = ["Perfil sano", "Glucosa y colesterol altos", "Hipertenso"];

export default function VistaModelos() {
  const { R } = useResultados();
  const { final, lr, rf, rfAjustado, gb, gbAjustado, porNombre } = derivados(R);
  const M = R.models;
  const base = M.filter((m) => !m.tuned);
  const brecha = (m: (typeof M)[number]) => m.train_acc - m.accuracy;
  const peor = M.reduce((a, b) => (brecha(b) > brecha(a) ? b : a));
  const ensambles = M.filter((m) => /Forest|Boosting/.test(m.name));
  const difEnsambles = Math.max(...ensambles.map((m) => m.cv_auc)) - Math.min(...ensambles.map((m) => m.cv_auc));
  const debil = M.reduce((a, b) => (b.cv_auc < a.cv_auc ? b : a));
  const techo = Math.max(...M.map((m) => m.cv_auc));
  const sa = R.sa;
  const aceptoPeores = sa.trace.filter((t) => t[6]).length;
  const G = R.grid, valoresGrid = G.map((g) => g[2]);
  const gmin = Math.min(...valoresGrid), gmax = Math.max(...valoresGrid);
  const arboles = [...new Set(G.map((g) => g[0]))], profundidades = [...new Set(G.map((g) => g[1]))];
  const imp = Object.fromEntries(R.importance);
  const curvas = [
    { m: lr, color: C.verde },
    { m: porNombre("KNN (k=25)"), color: C.ambar },
    { m: porNombre("Árbol de decisión"), color: C.tenue },
    { m: final, color: C.azul },
  ];
  const sil = Object.fromEntries(R.silhouette);
  const filasCSV = M.map((m) => [m.name, m.cv_auc, m.cv_auc_sd, m.train_acc, m.accuracy, m.precision, m.recall, m.specificity, m.f1, m.auc]);

  return (
    <>
      <TituloPagina titulo="Modelos y corridas" chip="Fases 4 a 8">
        Seis clasificadores supervisados en pipelines de scikit-learn, validación cruzada 5-fold y ajuste de hiperparámetros con GridSearchCV y simulated annealing.
      </TituloPagina>

      <Seccion kicker="4 · Algoritmos" titulo="Seis clasificadores y dos optimizadores">
        <div className="g3">
          {base.map((m) => (
            <div className="tarjeta" key={m.name}>
              <h3>{m.name}</h3>
              <p className="nota" style={{ margin: 0, color: "var(--texto)", fontSize: 14 }}>{DESCRIPCIONES[m.name]}</p>
            </div>
          ))}
        </div>
        <h3 style={{ marginTop: 22 }}>Optimización</h3>
        <div className="g2">
          <div className="tarjeta">
            <h3>Gradiente descendente</h3>
            <p>Así aprende la regresión logística: parte de pesos en cero y los corrige paso a paso en la dirección que más reduce la pérdida logarítmica J(w).</p>
            <span className="formula">w ← w − γ · ∇J(w)</span>
            <p style={{ marginTop: 10 }}>Lo implementamos desde cero con NumPy. <Link href="/entrenar">Ejecútalo en vivo en la API →</Link></p>
          </div>
          <div className="tarjeta">
            <h3>Simulated annealing</h3>
            <p>Metaheurística para ajustar los hiperparámetros del Gradient Boosting. Prueba configuraciones vecinas y a veces acepta una peor, con probabilidad e<sup>Δ/T</sup>, para escapar de óptimos locales. La temperatura T baja en cada iteración.</p>
            <span className="formula">Espacio: {fmt(sa.space_size)} combinaciones · evaluadas: {sa.evals}</span>
          </div>
        </div>
      </Seccion>

      <Seccion kicker="5 · Validación" titulo="Validación cruzada 5-fold y prueba final">
        <div className="g2">
          <div>
            <p><strong>1. Validación cruzada 5-fold</strong> sobre el 80 % de entrenamiento: el modelo se entrena 5 veces y cada vez se valida con un bloque distinto. Se reportan la media y la desviación estándar, y con ellas se eligen el modelo y los hiperparámetros.</p>
            <div className="pliegues" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((i) => (
                <div className="pliegue" key={i}>
                  <b>Iteración {i}</b>
                  {[1, 2, 3, 4, 5].map((j) => (
                    <span key={j} className={i === j ? "valida" : undefined}>{i === j ? "valida" : "entrena"}</span>
                  ))}
                </div>
              ))}
            </div>
            <p><strong>2. Prueba final</strong> con el 20 % reservado, que ningún modelo vio durante el entrenamiento ni el ajuste.</p>
            <p><strong>3. Sobreajuste:</strong> se compara la exactitud de entrenamiento con la de prueba. Una brecha grande indica que el modelo memoriza en lugar de generalizar.</p>
          </div>
          <div className="g2" style={{ gap: 12 }}>
            {METRICAS.map(([n, f, t]) => (
              <div className="tarjeta" key={n} style={{ padding: "14px 16px" }}>
                <h4>{n}</h4>
                <span className="formula" style={{ fontSize: 13 }}>{f}</span>
                <p className="nota" style={{ marginTop: 6 }}>{t}</p>
              </div>
            ))}
          </div>
        </div>
      </Seccion>

      <Seccion kicker="6.1 · Comparación de los modelos" titulo={`${M.length} configuraciones y un techo de AUC ≈ ${dec(techo, 2)}`}>
        <div className="tabla-envoltura">
          <table>
            <thead>
              <tr>
                <th>Modelo</th><th className="num">AUC (CV 5-fold)</th><th className="num">Acc. entren.</th><th className="num">Acc. prueba</th>
                <th className="num">Precisión</th><th className="num">Sensibilidad</th><th className="num">Especificidad</th><th className="num">F1</th><th className="num">AUC prueba</th>
              </tr>
            </thead>
            <tbody>
              {M.map((m) => (
                <tr key={m.name} className={[m.name === final.name ? "destacada" : "", m.tuned ? "ajustado" : ""].join(" ").trim() || undefined}>
                  <td>{m.tuned ? "↳ " : ""}{m.name}</td>
                  <td className="num">{dec(m.cv_auc)} ± {dec(m.cv_auc_sd)}</td>
                  <td className="num">{pct(m.train_acc)}</td><td className="num">{pct(m.accuracy)}</td>
                  <td className="num">{pct(m.precision)}</td><td className="num">{pct(m.recall)}</td>
                  <td className="num">{pct(m.specificity)}</td><td className="num">{pct(m.f1)}</td><td className="num">{dec(m.auc)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="tabla-pie">
          <p className="nota">
            Métricas de prueba con umbral 0,5. Fila resaltada: modelo final ({final.name}), el de mayor AUC en validación cruzada. Los
            ensambles empatan arriba: los separan {dec(difEnsambles, 4)} de AUC, menos que su desviación entre folds (≈ {dec(final.cv_auc_sd)}).
            Los modelos lineales quedan unos {dec(final.cv_auc - lr.cv_auc)} por debajo y {debil.name} es el más débil. La mayor brecha entre
            entrenamiento y prueba es la de {peor.name} ({fmt(brecha(peor) * 100, 1)} puntos): ningún modelo memoriza los datos.
          </p>
          <BotonCSV archivo="comparacion_modelos" encabezados={["modelo", "auc_cv", "auc_cv_desv", "acc_entrenamiento", "acc_prueba", "precision", "sensibilidad", "especificidad", "f1", "auc_prueba"]} filas={filasCSV} />
        </div>

        <div className="g2" style={{ marginTop: 18 }}>
          <Figura titulo="AUC en validación cruzada (media ± desviación estándar)" archivo="auc_validacion_cruzada"
            pie={<p className="nota">El eje empieza en 0,77 para que se vean las diferencias, que son pequeñas.</p>}>
            <GraficoCV modelos={M} final={final.name} />
          </Figura>
          <Figura titulo="Curvas ROC (conjunto de prueba)" archivo="curvas_roc"
            pie={
              <div className="leyenda">
                {curvas.map((c) => (
                  <span key={c.m.name}><i style={{ background: c.color }} />{c.m.name} · AUC {dec(c.m.auc)}</span>
                ))}
              </div>
            }>
            <GraficoROC curvas={curvas.map((c) => ({ nombre: c.m.name, color: c.color, puntos: c.m.roc, grueso: c.m.name === final.name }))} />
          </Figura>
        </div>

        <div className="tarjeta" style={{ marginTop: 18 }}>
          <h3>Importancia de las variables (Random Forest ajustado)</h3>
          <Barras anchoEtiqueta={9} filas={R.importance.map(([f, v]) => [NOMBRES[f] ?? f, v * 100, `${fmt(v * 100, 1)} %`] as [string, number, string])} max={R.importance[0][1] * 100} />
          <p className="nota" style={{ marginTop: 10 }}>
            Las presiones sistólica y diastólica suman el {fmt((imp.ap_hi + imp.ap_lo) * 100, 0)} % de la importancia, y con la edad y el
            colesterol se llega al {fmt((imp.ap_hi + imp.ap_lo + imp.age + imp.cholesterol) * 100, 0)} %. Fumar, el alcohol y el sexo aportan
            menos del 1 % cada uno.
          </p>
        </div>
      </Seccion>

      <Seccion kicker="6.2 · Ajuste de hiperparámetros" titulo="GridSearchCV y simulated annealing">
        <div className="g2">
          <div className="tarjeta">
            <h3>GridSearchCV · Random Forest (AUC con CV 5-fold)</h3>
            <div className="calor" role="table" aria-label="AUC de cada combinación de hiperparámetros">
              <div className="cab">max_depth ↓</div>
              {arboles.map((a) => <div className="cab" key={a}>{a} árboles</div>)}
              {profundidades.map((p) => [
                <div className="cab" key={`p${p}`}>{p}</div>,
                ...arboles.map((a) => {
                  const v = (G.find((g) => g[0] === a && g[1] === p) as [number, number, number])[2];
                  const t = gmax > gmin ? (v - gmin) / (gmax - gmin) : 1;
                  const mejor = R.grid_best.n_estimators === a && R.grid_best.max_depth === p;
                  return (
                    <div key={`${a}-${p}`} className={mejor ? "mejor" : undefined} style={{ background: `rgba(27, 111, 168, ${0.08 + t * 0.5})`, color: "var(--tinta)" }}>
                      {dec(v, 4)}
                    </div>
                  );
                }),
              ])}
            </div>
            <p className="nota" style={{ marginTop: 10 }}>
              {G.length} combinaciones × 5 folds = {G.length * 5} entrenamientos. La mejor es {R.grid_best.n_estimators} árboles con
              profundidad {R.grid_best.max_depth} (AUC {dec(R.grid_best.auc, 4)}). Con profundidad 6 los árboles se quedan cortos; desde 10 la
              ganancia se estanca. {Math.abs(rfAjustado.cv_auc - rf.cv_auc) < 0.0005 ? "La configuración inicial ya estaba entre las mejores." : ""}
            </p>
          </div>
          <Figura titulo="Simulated annealing · Gradient Boosting (AUC con CV 3-fold)" archivo="simulated_annealing"
            pie={
              <>
                <div className="leyenda">
                  <span><i style={{ background: C.azul }} />Mejor encontrado</span>
                  <span><i style={{ background: C.tinta }} />Solución actual</span>
                  <span><i style={{ background: C.ambar }} />Acepta una peor</span>
                  <span><i style={{ background: C.gris }} />Candidato rechazado</span>
                </div>
                <p className="nota">
                  Arranca desde una configuración mala a propósito (learning_rate {fmt(sa.start.learning_rate, 2)}, profundidad {sa.start.max_depth};
                  AUC {dec(sa.start_auc, 4)}) y llega a AUC {dec(sa.best_auc, 4)} con learning_rate {fmt(sa.best.learning_rate, 2)}, profundidad{" "}
                  {sa.best.max_depth}, {sa.best.max_iter} iteraciones y l2 {fmt(sa.best.l2_regularization, 1)}. Aceptó {aceptoPeores} movimientos
                  peores mientras la temperatura era alta y solo evaluó {sa.evals} de {fmt(sa.space_size)} combinaciones (T₀ = {fmt(sa.T0, 3)},
                  α = {fmt(sa.alpha, 2)}). Reentrenado con CV 5-fold, subió el AUC del Gradient Boosting en {dec(gbAjustado.cv_auc - gb.cv_auc, 4)}.
                </p>
              </>
            }>
            <GraficoSA sa={sa} />
          </Figura>
        </div>
      </Seccion>

      <section className="seccion">
        <details className="tarjeta">
          <summary style={{ cursor: "pointer", fontWeight: 600, color: "var(--tinta)" }}>
            Anexo: análisis no supervisado complementario (K-Means)
          </summary>
          <p style={{ marginTop: 12 }}>
            Este anexo no forma parte del modelo ni del predictor. Agrupamos a los pacientes con K-Means usando solo su perfil clínico
            (edad, IMC, presiones, colesterol y glucosa), <em>sin ver la etiqueta</em>, para comprobar si los datos tienen una estructura que
            coincida con el diagnóstico. El número de grupos se eligió con el método del codo y el coeficiente silhouette.
          </p>
          <div className="g2">
            <Figura titulo="Método del codo (barras) y silhouette (línea)" archivo="kmeans_codo"
              pie={<p className="nota">La inercia cae fuerte hasta k = 3. El silhouette es máximo en k = 3 ({dec(sil[3])}, apenas por encima de k = 2 con {dec(sil[2])}).</p>}>
              <GraficoCodo codo={R.elbow} silueta={R.silhouette} />
            </Figura>
            <Figura titulo="IMC frente a presión sistólica, por grupo" archivo="kmeans_dispersion"
              pie={<p className="nota">Muestra aleatoria de 1 200 pacientes.</p>}>
              <GraficoDispersion puntos={R.scatter} colores={COLORES_GRUPOS} />
            </Figura>
          </div>
          <div className="g3" style={{ marginTop: 14 }}>
            {R.clusters.map((c, i) => (
              <div className="tarjeta" key={i} style={{ borderTop: `4px solid ${COLORES_GRUPOS[i]}` }}>
                <h4>Grupo {i + 1}: {NOMBRES_GRUPOS[i]}</h4>
                <div className="kpi" style={{ border: 0, padding: 0 }}>
                  <div className={`valor${i === 2 ? " rojo" : ""}`}>{fmt(c.rate * 100, 0)} %</div>
                  <div className="pie-kpi">tienen enfermedad · {fmt(c.n)} pacientes</div>
                </div>
                <p className="nota" style={{ marginTop: 8 }}>
                  Edad media {fmt(c.age, 1)} · IMC {fmt(c.imc, 1)} · presión {fmt(c.ap_hi, 0)}/{fmt(c.ap_lo, 0)} · colesterol {fmt(c.chol, 2)} · glucosa {fmt(c.gluc, 2)}
                </p>
              </div>
            ))}
          </div>
          <p className="nota" style={{ marginTop: 10 }}>
            Sin ver la etiqueta, K-Means separó un grupo hipertenso con el {fmt(R.clusters[2].rate * 100, 0)} % de casos y uno sano con el{" "}
            {fmt(R.clusters[0].rate * 100, 0)} %: refuerza, desde otro enfoque, que la presión arterial es el factor que más separa a los pacientes.
          </p>
        </details>
      </section>
    </>
  );
}
