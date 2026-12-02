"use client";

import { Barras, BotonCSV, Seccion, TituloPagina } from "@/components/ui";
import { dec, fmt, pct } from "@/lib/formato";
import { derivados, useResultados } from "@/lib/resultados";

const VARIABLES: [string, string, string, string?][] = [
  ["age", "Edad (en días en el original)", "Objetiva", "age"],
  ["height", "Altura (cm)", "Objetiva", "height"],
  ["weight", "Peso (kg)", "Objetiva", "weight"],
  ["gender", "Sexo (1 mujer, 2 hombre)", "Objetiva"],
  ["ap_hi", "Presión sistólica (mmHg)", "Examen", "ap_hi"],
  ["ap_lo", "Presión diastólica (mmHg)", "Examen", "ap_lo"],
  ["cholesterol", "Colesterol (1 normal, 2 elevado, 3 muy elevado)", "Examen"],
  ["gluc", "Glucosa (1 normal, 2 elevada, 3 muy elevada)", "Examen"],
  ["smoke", "Fuma (0/1)", "Subjetiva"],
  ["alco", "Consume alcohol (0/1)", "Subjetiva"],
  ["active", "Actividad física (0/1)", "Subjetiva"],
  ["cardio", "Enfermedad cardiovascular (etiqueta)", "Objetivo y"],
];

export default function VistaProblema() {
  const { R } = useResultados();
  const { eliminados } = derivados(R);
  const [sanos, enfermos] = R.class_balance;
  const total = sanos + enfermos;
  const hs = R.habits.smoke, ha = R.habits.alco;
  const filasVariables = VARIABLES.map(([v, d, t, k]) => {
    const s = k ? R.raw_stats[k] : undefined;
    return [v, d, t, s ? s.min : "", s ? s.max : ""];
  });

  return (
    <>
      <TituloPagina titulo="El problema y los datos" chip="Fases 1 a 3">
        Definición del problema, recolección de los datos y preprocesamiento, siguiendo el ciclo de vida del ML supervisado visto en clase.
      </TituloPagina>

      <Seccion kicker="1 · Definición del problema" titulo="Un problema de clasificación binaria">
        <div className="g2">
          <div>
            <p>
              Las enfermedades cardiovasculares son la principal causa de muerte en el mundo, y muchas se pueden prevenir si el
              riesgo se detecta a tiempo. El trabajo se alinea con la <strong>meta 3.4 del ODS 3</strong>: reducir la mortalidad
              prematura por enfermedades no transmisibles mediante la prevención.
            </p>
            <p>
              <strong>Objetivo:</strong> a partir del examen de un paciente, predecir si tiene enfermedad cardiovascular
              (<code>cardio = 1</code>) o no (<code>cardio = 0</code>). Como la salida es una clase y no un número, es una tarea de{" "}
              <strong>clasificación supervisada</strong>. Los modelos también estiman la probabilidad, lo que permite elegir el umbral
              de decisión según el costo de cada error.
            </p>
          </div>
          <div className="tarjeta suave">
            <h3>Planteamiento formal</h3>
            <p style={{ marginBottom: 6 }}><strong>Entrada X:</strong> 12 variables del paciente (11 originales y el IMC calculado).</p>
            <p style={{ marginBottom: 6 }}><strong>Salida y:</strong> 0 = sano, 1 = con enfermedad.</p>
            <p style={{ marginBottom: 6 }}><strong>Modelo:</strong> <span className="formula">h(X) = ŷ, ŷ ∈ {"{0, 1}"}</span></p>
            <p><strong>Probabilidad:</strong> P(y = 1 | X), que se compara con un umbral para decidir.</p>
          </div>
        </div>
        <h3 style={{ marginTop: 22 }}>Métricas de éxito (fijadas antes de entrenar)</h3>
        <div className="g3">
          <div className="tarjeta destacada">
            <h3>Criterio de éxito</h3>
            <p><strong style={{ fontSize: 22 }}>Sensibilidad ≥ 80 %</strong></p>
            <p>En un cribado, un falso negativo (un enfermo que el modelo da por sano) es el error más costoso.</p>
          </div>
          <div className="tarjeta">
            <h3>Métrica de comparación</h3>
            <p><strong>AUC-ROC con validación cruzada 5-fold.</strong> Mide si el modelo ordena a los enfermos por encima de los sanos sin depender del umbral; sirve para elegir el modelo y sus hiperparámetros.</p>
          </div>
          <div className="tarjeta">
            <h3>Métricas complementarias</h3>
            <p>Exactitud, precisión, especificidad y F1, para controlar cuántos falsos positivos cuesta alcanzar esa sensibilidad.</p>
          </div>
        </div>
      </Seccion>

      <Seccion
        kicker="2 · Base de datos"
        titulo="Cardiovascular Disease (Kaggle)"
        intro={
          <p>
            {fmt(R.raw_rows)} registros de exámenes médicos con 11 características y una etiqueta. Hay variables objetivas (datos del
            paciente), de examen (medidas en la consulta) y subjetivas (lo que declara el paciente). Fuente:{" "}
            <a href="https://www.kaggle.com/datasets/sulianova/cardiovascular-disease-dataset" target="_blank" rel="noreferrer">
              kaggle.com/datasets/sulianova/cardiovascular-disease-dataset
            </a>
            .
          </p>
        }
      >
        <div className="tabla-envoltura">
          <table>
            <thead>
              <tr><th>Variable</th><th>Descripción</th><th>Tipo</th><th className="num">Mín. original</th><th className="num">Máx. original</th></tr>
            </thead>
            <tbody>
              {filasVariables.map(([v, d, t, mn, mx]) => (
                <tr key={String(v)}>
                  <td><code>{v}</code></td><td>{d}</td><td>{t}</td>
                  <td className="num">{mn === "" ? "" : fmt(Number(mn))}</td>
                  <td className="num">{mx === "" ? "" : fmt(Number(mx))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="tabla-pie">
          <p className="nota">
            El dataset no documenta qué código corresponde a cada sexo: lo deducimos por la altura media ({fmt(R.height_by_gender[0], 1)} cm
            en el código 1 y {fmt(R.height_by_gender[1], 1)} cm en el 2). Los extremos delatan errores de captura: presiones negativas, una
            sistólica de {fmt(R.raw_stats.ap_hi.max)} mmHg y personas de {fmt(R.raw_stats.height.min)} cm.
          </p>
          <BotonCSV archivo="variables_dataset" encabezados={["variable", "descripcion", "tipo", "min_original", "max_original"]} filas={filasVariables} />
        </div>
      </Seccion>

      <Seccion kicker="3 · Preprocesamiento" titulo={`De ${fmt(R.raw_rows)} a ${fmt(R.clean_rows)} registros válidos`}>
        <div className="g2">
          <div>
            <h3>Limpieza</h3>
            <ol className="lista">
              <li>Duplicados exactos: <strong>{fmt(R.dupes)}</strong> filas eliminadas.</li>
              {R.clean_steps.map(([t, n]) => (
                <li key={t}>{t}: <strong>{fmt(n)}</strong> filas eliminadas.</li>
              ))}
              <li>Valores faltantes: <strong>{R.missing ? fmt(R.missing) : "ninguno"}</strong>.</li>
            </ol>
            <p className="nota" style={{ marginTop: 8 }}>En total se eliminaron {fmt(eliminados)} registros ({pct(eliminados / R.raw_rows)}).</p>
            <h3 style={{ marginTop: 18 }}>Transformación</h3>
            <ol className="lista">
              <li>Edad: de días a años (<code>age / 365,25</code>).</li>
              <li>Variable nueva: <strong>IMC</strong> = peso / altura² (en metros).</li>
              <li>Sexo recodificado a binario (1 = hombre, 0 = mujer).</li>
              <li>Colesterol y glucosa ya son ordinales (1, 2, 3) y se mantienen como números.</li>
              <li><strong>Pipeline</strong> de scikit-learn: <code>StandardScaler</code> + modelo. El escalador se ajusta solo con los datos de entrenamiento de cada fold, así no se filtra información de la prueba.</li>
              <li>División estratificada 80/20 con <code>random_state=42</code>, para que el resultado sea reproducible.</li>
            </ol>
          </div>
          <div className="columna">
            <div className="tarjeta">
              <h3>Balance de clases tras la limpieza</h3>
              <Barras anchoEtiqueta={9} filas={[["Sin enfermedad", (sanos / total) * 100, fmt(sanos)], ["Con enfermedad", (enfermos / total) * 100, fmt(enfermos)]]} />
              <p className="nota" style={{ marginTop: 10 }}>Las clases están casi al 50/50: no hace falta sobremuestrear (SMOTE) y la exactitud es una métrica válida, aunque no la única.</p>
            </div>
            <div className="tarjeta">
              <h3>Entrenamiento y prueba</h3>
              <Barras anchoEtiqueta={9} color="gris" filas={[["Entrenamiento", 80, fmt(R.split[0])], ["Prueba", 20, fmt(R.split[1])]]} />
              <p className="nota" style={{ marginTop: 10 }}>El 20 % de prueba no se usa hasta elegir el modelo y el umbral.</p>
            </div>
          </div>
        </div>
      </Seccion>

      <Seccion kicker="Análisis exploratorio" titulo="El riesgo sube con la presión, la edad, el IMC y el colesterol">
        <div className="g2">
          <div className="tarjeta"><h4>% con enfermedad por presión sistólica (mmHg)</h4><Barras filas={R.by_bp} /></div>
          <div className="tarjeta"><h4>% con enfermedad por edad</h4><Barras filas={R.by_age} /></div>
          <div className="tarjeta"><h4>% con enfermedad por IMC</h4><Barras filas={R.by_imc} /></div>
          <div className="tarjeta"><h4>% con enfermedad por colesterol</h4><Barras filas={R.by_chol.map(([k, v]) => [["Normal", "Elevado", "Muy elevado"][k - 1], v] as [string, number])} /></div>
        </div>
        <div className="tarjeta aviso" style={{ marginTop: 18 }}>
          <h3>Hallazgo: en estos datos, fumar y beber parecen «proteger». No es así.</h3>
          <p>
            Entre quienes declaran fumar, el {pct(hs[1].rate)} tiene enfermedad, frente al {pct(hs[0].rate)} de quienes no fuman. Con el
            alcohol pasa lo mismo: {pct(ha[1].rate)} frente a {pct(ha[0].rate)}. Las correlaciones son casi nulas ({dec(R.corr.smoke)} y{" "}
            {dec(R.corr.alco)}). Hay tres explicaciones posibles:
          </p>
          <ol className="lista">
            <li><strong>Dato autodeclarado:</strong> la gente suele no declarar que fuma o bebe.</li>
            <li><strong>Confusión:</strong> el {pct(hs[1].men, 0)} de los fumadores son hombres (frente al {pct(hs[0].men, 0)} de los no fumadores), y son algo más jóvenes ({fmt(hs[1].age, 1)} frente a {fmt(hs[0].age, 1)} años).</li>
            <li><strong>Causalidad inversa:</strong> a quien ya está enfermo el médico le pide dejar el tabaco y el alcohol, así que en el examen aparece como «no fuma».</li>
          </ol>
          <p style={{ marginTop: 8 }}>
            <strong>Lección:</strong> correlación no implica causalidad. Un modelo aprende los patrones de los datos, sesgos incluidos, y no
            verdades médicas. Por eso estas variables no se usan en el predictor.
          </p>
        </div>
      </Seccion>
    </>
  );
}
