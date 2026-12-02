"use client";

import { Seccion, TituloPagina } from "@/components/ui";
import { API_URL } from "@/lib/api";
import { EQUIPO } from "@/lib/equipo";
import { dec, fmt, pct } from "@/lib/formato";
import { derivados, useResultados } from "@/lib/resultados";

const COMPONENTES: [string, string][] = [
  ["ml/entrenar.py", "Ciclo de vida completo: limpieza, análisis exploratorio, pipelines, validación cruzada, GridSearchCV, simulated annealing, umbral, gradiente descendente y K-Means. Genera resultados.json y los modelos .joblib."],
  ["backend/cardio_core/modelos.py", "Carga los modelos serializados con joblib una sola vez y calcula la predicción y el aporte de cada variable."],
  ["backend/cardio_core/evaluacion.py", "Matriz de confusión y métricas del modelo final con cualquier umbral, sobre el conjunto de prueba."],
  ["backend/cardio_core/descenso.py", "Gradiente descendente desde cero con NumPy, con los mismos datos escalados del entrenamiento."],
  ["backend/main.py", "API FastAPI: rutas, validación con Pydantic y mensajes de error en español. Documentación interactiva en /docs."],
  ["backend/tests/test_api.py", "18 pruebas automáticas con pytest (por ejemplo, que la API reproduce las cifras del informe)."],
  ["frontend/src (app, components, lib)", "Interfaz en Next.js (React y TypeScript): seis pantallas, gráficos SVG y descargas en PNG y CSV."],
];

const RUTAS: [string, string, string][] = [
  ["GET", "/api/salud", "Estado de la API y de los modelos cargados"],
  ["GET", "/api/resultados", "Todas las cifras del entrenamiento"],
  ["POST", "/api/predecir", "Riesgo con la regresión logística clínica (6 variables)"],
  ["POST", "/api/predecir/modelo-final", "Riesgo con el modelo final (12 variables) y el umbral 0,37"],
  ["GET", "/api/umbral?valor=0.37", "Matriz de confusión y métricas con el umbral indicado"],
  ["POST", "/api/descenso-gradiente", "Entrena la regresión logística con gradiente descendente"],
];

const REFERENCIAS = [
  "Delgadillo, R. (2026). Material del curso Sistemas Inteligentes: ciclo de vida del ML supervisado, métricas, gradiente descendente y proyecto end to end. UNMSM.",
  "Ulianova, S. (2019). Cardiovascular disease dataset [Conjunto de datos]. Kaggle. https://www.kaggle.com/datasets/sulianova/cardiovascular-disease-dataset",
  "Organización Mundial de la Salud. (s. f.). Enfermedades cardiovasculares. https://www.who.int/es/health-topics/cardiovascular-diseases",
  "Ministerio de Salud. (2025). Más de cinco millones de peruanos sufren de hipertensión arterial y la mitad no lo sabe [Nota de prensa].",
  "Pedregosa, F., et al. (2011). Scikit-learn: Machine learning in Python. Journal of Machine Learning Research, 12, 2825–2830.",
  "Breiman, L. (2001). Random forests. Machine Learning, 45(1), 5–32.",
  "Friedman, J. H. (2001). Greedy function approximation: A gradient boosting machine. The Annals of Statistics, 29(5), 1189–1232.",
  "Kirkpatrick, S., Gelatt, C. D., & Vecchi, M. P. (1983). Optimization by simulated annealing. Science, 220(4598), 671–680.",
  "Ramírez, S. (2026). FastAPI documentation. https://fastapi.tiangolo.com/",
  "Vercel Inc. (2026). Next.js documentation. https://nextjs.org/docs",
];

export default function VistaConclusiones() {
  const { R, salud } = useResultados();
  const { final, lr, rf, rfAjustado, gb, gbAjustado, eliminados } = derivados(R);
  const f37 = R.thresholds.find((t) => t[0] === R.th_rec80);
  const sens37 = f37 ? f37[4] / (f37[4] + f37[3]) : 0.8;
  const imp = Object.fromEntries(R.importance);
  const conclusiones = [
    <><strong>{final.name}</strong> es el modelo final: AUC {dec(final.cv_auc)} en validación cruzada y {dec(final.auc)} en prueba, con exactitud del {pct(final.accuracy)}. Los ensambles empatan entre sí y ni el modelo más simple queda lejos: <strong>el límite lo ponen los datos, no el algoritmo</strong>.</>,
    <>El ajuste de hiperparámetros mejoró poco: {Math.abs(rfAjustado.cv_auc - rf.cv_auc) < 0.0005 ? "GridSearch confirmó que la configuración inicial de Random Forest ya estaba entre las mejores" : `GridSearch cambió el AUC de Random Forest en ${dec(rfAjustado.cv_auc - rf.cv_auc, 4)}`} y el simulated annealing subió el del Gradient Boosting en {dec(gbAjustado.cv_auc - gb.cv_auc, 4)}. Aun así, el SA encontró una buena configuración evaluando solo {R.sa.evals} de {fmt(R.sa.space_size)} combinaciones.</>,
    <>La <strong>regresión logística</strong>, la más simple e interpretable, queda a solo {fmt((final.auc - lr.auc) * 100, 1)} puntos de AUC del mejor modelo; por eso la usamos en el predictor. Nuestro gradiente descendente desde cero llega a los mismos pesos que scikit-learn.</>,
    <>El <strong>umbral</strong> importa tanto como el modelo: con 0,5 el modelo detecta solo el {pct(final.recall, 0)} de los enfermos; con {fmt(R.th_rec80, 2)} la sensibilidad sube al {pct(sens37, 0)} y se cumple el criterio de éxito fijado al inicio.</>,
    <>La <strong>presión arterial</strong> domina la predicción ({fmt((imp.ap_hi + imp.ap_lo) * 100, 0)} % de la importancia): entre quienes tienen 140–159 mmHg, el {fmt(R.by_bp[3][1], 0)} % tiene enfermedad, frente al {fmt(R.by_bp[0][1], 0)} % de quienes tienen menos de 120.</>,
    <>El <strong>preprocesamiento</strong> fue imprescindible: había {fmt(eliminados)} registros con medidas imposibles. Además, los hábitos autodeclarados resultaron engañosos: correlación no implica causalidad.</>,
  ];

  return (
    <>
      <TituloPagina titulo="Conclusiones y equipo" chip="Cierre">
        Lo que aprendimos, las limitaciones del modelo, cómo está construida la aplicación y quiénes la hicimos.
      </TituloPagina>

      <Seccion kicker="7 · Conclusiones" titulo="Lo que aprendimos">
        <div className="g2">
          <ol className="lista" style={{ fontSize: 15 }}>
            {conclusiones.map((c, i) => <li key={i} style={{ marginBottom: 10 }}>{c}</li>)}
          </ol>
          <div className="columna">
            <div className="tarjeta">
              <h3>Limitaciones</h3>
              <p>
                Hay pocas variables y varias son autodeclaradas. Faltan historia familiar, perfil lipídico (LDL/HDL), diabetes diagnosticada y
                electrocardiograma, que es donde está la información para pasar del 80 % de AUC. Los datos vienen de una sola fuente, no
                peruana: habría que validarlos con datos clínicos locales antes de cualquier uso real.
              </p>
            </div>
            <div className="tarjeta">
              <h3>Trabajo futuro</h3>
              <ul className="lista">
                <li>Validar el modelo con datos clínicos peruanos (ENDES o establecimientos del primer nivel).</li>
                <li>Incorporar variables más informativas y probar XGBoost y redes neuronales.</li>
                <li>Explicar cada predicción con SHAP o LIME.</li>
              </ul>
            </div>
          </div>
        </div>
      </Seccion>

      <Seccion kicker="Fase 9 · Implementación" titulo="Arquitectura de la aplicación"
        intro={<p>El modelo se serializó con <code>joblib.dump()</code> y se sirve con una API en FastAPI que consume esta interfaz en Next.js. Se despliegan como dos proyectos en Vercel: el backend (carpeta <code>backend</code>) y el frontend (carpeta <code>frontend</code>).</p>}>
        <div className="tabla-envoltura">
          <table>
            <thead><tr><th>Componente</th><th>Descripción</th></tr></thead>
            <tbody>{COMPONENTES.map(([c, d]) => <tr key={c}><td style={{ whiteSpace: "nowrap" }}><code style={{ overflowWrap: "normal" }}>{c}</code></td><td>{d}</td></tr>)}</tbody>
          </table>
        </div>
        <div className="columna" style={{ marginTop: 18 }}>
          <div className="tarjeta">
            <div className="tarjeta-cabeza">
              <h3>Rutas de la API</h3>
              <a className="btn chico" href={`${API_URL}/docs`} target="_blank" rel="noreferrer">Abrir /docs ↗</a>
            </div>
            <div className="tabla-envoltura">
              <table>
                <thead><tr><th>Método</th><th>Ruta</th><th>Qué hace</th></tr></thead>
                <tbody>{RUTAS.map(([m, r, d]) => <tr key={r}><td>{m}</td><td style={{ whiteSpace: "nowrap" }}><code style={{ overflowWrap: "normal" }}>{r}</code></td><td>{d}</td></tr>)}</tbody>
              </table>
            </div>
          </div>
          <div className="tarjeta suave">
            <h3>Estado del backend</h3>
            {salud ? (
              <ul className="lista">
                <li>API en <code>{API_URL}</code>, versión {salud.version}.</li>
                <li>Modelo final: {salud.modelo_final.nombre}, umbral {fmt(salud.modelo_final.umbral, 2)}.</li>
                <li>Predictor: {salud.predictor.variables.length} variables, AUC {dec(salud.predictor.auc_prueba)}.</li>
                <li>scikit-learn {salud.sklearn_instalado}{salud.versiones_coinciden ? " (la misma versión del entrenamiento)" : ` (entrenado con ${salud.sklearn_entrenamiento}: conviene reentrenar)`}.</li>
                <li>{fmt(salud.n_entrenamiento)} pacientes de entrenamiento y {fmt(salud.n_prueba)} de prueba.</li>
              </ul>
            ) : (
              <p>No hay conexión con la API en <code>{API_URL}</code>. La web muestra los resultados guardados; el entrenamiento en vivo, el umbral y el predictor necesitan el backend encendido.</p>
            )}
          </div>
        </div>
      </Seccion>

      <Seccion kicker="Equipo" titulo={`Integrantes · ${EQUIPO.grupo}`}>
        <div className="g2">
          <ul className="integrantes">
            {EQUIPO.integrantes.map(([n, c]) => <li key={c}><span>{n}</span><span className="codigo">{c}</span></li>)}
          </ul>
          <div>
            <h3>Curso</h3>
            <p>{EQUIPO.curso} · {EQUIPO.universidad}, {EQUIPO.facultad} · Semestre {EQUIPO.semestre}</p>
            <h3>Docente</h3>
            <p>{EQUIPO.docente}</p>
          </div>
        </div>
      </Seccion>

      <Seccion kicker="Fuentes" titulo="Referencias principales">
        <ol className="referencias">{REFERENCIAS.map((r) => <li key={r}>{r}</li>)}</ol>
      </Seccion>
    </>
  );
}
