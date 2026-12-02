"use client";

import Link from "next/link";
import { Kpi } from "@/components/ui";
import { dec, fmt, pct } from "@/lib/formato";
import { derivados, useResultados } from "@/lib/resultados";

const PASOS = [
  { n: "01", titulo: "Plantea el problema", texto: "Datos, limpieza, análisis exploratorio y métricas de éxito.", href: "/problema" },
  { n: "02", titulo: "Compara los modelos", texto: "Seis clasificadores, validación cruzada y ajuste de hiperparámetros.", href: "/modelos" },
  { n: "03", titulo: "Entrena en vivo", texto: "La API ejecuta el gradiente descendente con la tasa que elijas.", href: "/entrenar" },
  { n: "04", titulo: "Ajusta el umbral", texto: "Mueve el umbral y mira cómo cambian la matriz de confusión y la sensibilidad.", href: "/umbral" },
  { n: "05", titulo: "Predice el riesgo", texto: "La API carga el modelo serializado y estima el riesgo de un paciente.", href: "/predictor" },
];

export default function VistaInicio() {
  const { R } = useResultados();
  const { final, eliminados } = derivados(R);
  const fila37 = R.thresholds.find((t) => t[0] === R.th_rec80);
  const sens37 = fila37 ? fila37[4] / (fila37[4] + fila37[3]) : 0.8;
  return (
    <>
      <section className="portada">
        <p className="kicker">Machine learning · ODS 3: salud y bienestar</p>
        <h1>¿Puede un modelo detectar quién tiene enfermedad cardiovascular?</h1>
        <p className="lead">
          Con {fmt(R.clean_rows)} exámenes médicos comparamos seis clasificadores supervisados, ajustamos sus
          hiperparámetros con GridSearch y simulated annealing, y elegimos el umbral adecuado para un cribado. El mejor
          modelo acierta casi 3 de cada 4 diagnósticos ({pct(final.accuracy)}) con datos de una consulta básica.
        </p>
        <div className="botones">
          <Link className="btn primario" href="/predictor">Probar el predictor →</Link>
          <Link className="btn" href="/problema">Ver el problema</Link>
        </div>
      </section>

      <section className="seccion">
        <p className="kicker">Por qué importa</p>
        <div className="g3">
          <Kpi etiqueta="Mundo · enfermedades cardiovasculares" valor="19,8 M" pie="muertes al año; son la primera causa de muerte · OMS (s. f.)" grande />
          <Kpi etiqueta="Perú · hipertensión (15 años a más)" valor="19,3 %" pie="más de cinco millones de personas; la mitad no lo sabe · Minsa (2025), ENDES 2023" grande />
          <Kpi etiqueta="Perú · hipertensión (60 años a más)" valor="50,1 %" pie="el riesgo crece con la edad · INEI, ENDES 2025" grande />
        </div>
        <p className="nota" style={{ marginTop: 8 }}>
          Las cifras de contexto son reales; el modelo se entrena con un dataset público de Kaggle, que no proviene de
          pacientes peruanos.{" "}
          <a href="https://www.who.int/es/health-topics/cardiovascular-diseases" target="_blank" rel="noreferrer">Ver la página de la OMS ↗</a>
        </p>
      </section>

      <section className="seccion">
        <p className="kicker">El modelo en cifras</p>
        <div className="g4">
          <Kpi etiqueta="Pacientes tras la limpieza" valor={fmt(R.clean_rows)} pie={`${fmt(eliminados)} registros con errores eliminados`} color="tinta" />
          <Kpi etiqueta="Exactitud del modelo final" valor={pct(final.accuracy)} pie={`${final.name}, con umbral 0,5`} />
          <Kpi etiqueta="AUC-ROC en prueba" valor={dec(final.auc)} pie={`${dec(final.cv_auc)} en validación cruzada 5-fold`} />
          <Kpi etiqueta="Sensibilidad con umbral 0,37" valor={pct(sens37, 0)} pie="cumple el criterio de éxito (≥ 80 %)" color="verde" />
        </div>
      </section>

      <section className="seccion">
        <p className="kicker">Cómo recorrer la aplicación</p>
        <h2>Del dato al diagnóstico</h2>
        <div className="g-auto">
          {PASOS.map((p) => (
            <Link key={p.n} href={p.href} className="tarjeta paso-tarjeta">
              <h3>
                <span><span className="numero">{p.n}</span>{p.titulo}</span>
                <span aria-hidden="true">↗</span>
              </h3>
              <p>{p.texto}</p>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
