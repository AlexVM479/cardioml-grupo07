"use client";

import { useEffect, useRef, useState } from "react";
import { TituloPagina } from "@/components/ui";
import { api, API_URL } from "@/lib/api";
import { dec, fmt, NOMBRES, pct } from "@/lib/formato";
import { derivados, useResultados } from "@/lib/resultados";
import type { Paciente, Prediccion, PrediccionFinal } from "@/lib/tipos";

type Campos = { edad: string; altura: string; peso: string; sistolica: string; diastolica: string; colesterol: "1" | "2" | "3"; activo: boolean };

const PERFILES: Record<string, Campos> = {
  "Persona sana": { edad: "40", altura: "165", peso: "60", sistolica: "115", diastolica: "75", colesterol: "1", activo: true },
  "Hipertenso": { edad: "55", altura: "172", peso: "88", sistolica: "150", diastolica: "95", colesterol: "2", activo: false },
  "Riesgo alto": { edad: "62", altura: "158", peso: "92", sistolica: "170", diastolica: "100", colesterol: "3", activo: false },
};

const NUMERICOS: { clave: keyof Campos; etiqueta: string; unidad: string; min: number; max: number }[] = [
  { clave: "edad", etiqueta: "Edad", unidad: "años", min: 30, max: 65 },
  { clave: "altura", etiqueta: "Altura", unidad: "cm", min: 130, max: 210 },
  { clave: "peso", etiqueta: "Peso", unidad: "kg", min: 35, max: 200 },
  { clave: "sistolica", etiqueta: "Presión sistólica", unidad: "mmHg", min: 80, max: 220 },
  { clave: "diastolica", etiqueta: "Presión diastólica", unidad: "mmHg", min: 40, max: 140 },
];

function aPaciente(c: Campos): Paciente | null {
  const n = (s: string) => (s.trim() === "" ? NaN : Number(s));
  const p = { edad: n(c.edad), altura: n(c.altura), peso: n(c.peso), sistolica: n(c.sistolica), diastolica: n(c.diastolica) };
  if (Object.values(p).some((v) => !Number.isFinite(v))) return null;
  return { ...p, colesterol: Number(c.colesterol) as 1 | 2 | 3, activo: c.activo };
}

export default function VistaPredictor() {
  const { R } = useResultados();
  const { lr } = derivados(R);
  const [campos, setCampos] = useState<Campos>(PERFILES["Hipertenso"]);
  const [res, setRes] = useState<Prediccion | null>(null);
  const [error, setError] = useState<string>();
  const [cargando, setCargando] = useState(false);
  const pedido = useRef(0);

  const [extras, setExtras] = useState({ sexo: "hombre" as "mujer" | "hombre", glucosa: "1" as "1" | "2" | "3", fuma: false, alcohol: false });
  const [resFinal, setResFinal] = useState<PrediccionFinal | null>(null);
  const [errorFinal, setErrorFinal] = useState<string>();
  const [cargandoFinal, setCargandoFinal] = useState(false);

  const paciente = aPaciente(campos);

  useEffect(() => {
    const id = ++pedido.current;
    if (!paciente) {
      setRes(null);
      setError("Completa todos los campos.");
      return;
    }
    setCargando(true);
    const t = setTimeout(async () => {
      try {
        const r = await api.predecir(paciente);
        if (id === pedido.current) { setRes(r); setError(undefined); }
      } catch (e) {
        if (id === pedido.current) { setRes(null); setError(e instanceof Error ? e.message : String(e)); }
      } finally {
        if (id === pedido.current) setCargando(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [campos]);

  const cambiar = (clave: keyof Campos, valor: string | boolean) => {
    setCampos((c) => ({ ...c, [clave]: valor }));
    setResFinal(null);
  };

  const calcularFinal = async () => {
    if (!paciente) return;
    setCargandoFinal(true);
    setErrorFinal(undefined);
    try {
      setResFinal(await api.predecirFinal({ ...paciente, sexo: extras.sexo, glucosa: Number(extras.glucosa) as 1 | 2 | 3, fuma: extras.fuma, alcohol: extras.alcohol }));
    } catch (e) {
      setErrorFinal(e instanceof Error ? e.message : String(e));
    } finally {
      setCargandoFinal(false);
    }
  };

  const perfilActivo = Object.entries(PERFILES).find(([, v]) => JSON.stringify(v) === JSON.stringify(campos))?.[0];
  const aportes = res ? res.aportes.filter((a) => Math.abs(a.aporte) > 0.02) : [];
  const maxAporte = Math.max(...aportes.map((a) => Math.abs(a.aporte)), 0.0001);

  return (
    <>
      <TituloPagina titulo="Predictor de riesgo" chip="Fase 9 · Implementación">
        La API carga <code>modelo_predictor.joblib</code>, una regresión logística con variables clínicas (AUC {dec(R.lr.auc)}, casi igual a la del modelo con las 12 variables: {dec(lr.auc)}), y devuelve la probabilidad.
      </TituloPagina>

      <div className="panel-layout">
        <aside className="tarjeta panel">
          <h3>Datos del paciente</h3>
          <p className="nota" style={{ marginTop: -2 }}><span className="chip">Entrada</span>Lo que se mide en una consulta básica.</p>
          <div className="preajustes" role="group" aria-label="Perfiles de ejemplo">
            {Object.keys(PERFILES).map((k) => (
              <button key={k} type="button" className={perfilActivo === k ? "activo" : undefined} onClick={() => { setCampos(PERFILES[k]); setResFinal(null); }}>
                {k}
              </button>
            ))}
          </div>
          <div className="form-2">
            {NUMERICOS.map((f) => (
              <label className="campo" key={f.clave}>
                <span>{f.etiqueta} <span className="unidad">{f.unidad}</span></span>
                <input type="number" inputMode="decimal" min={f.min} max={f.max} value={campos[f.clave] as string}
                  onChange={(e) => cambiar(f.clave, e.target.value)} />
              </label>
            ))}
            <label className="campo">
              <span>Colesterol</span>
              <select value={campos.colesterol} onChange={(e) => cambiar("colesterol", e.target.value)}>
                <option value="1">Normal</option>
                <option value="2">Elevado</option>
                <option value="3">Muy elevado</option>
              </select>
            </label>
          </div>
          <label className="casilla">
            <input type="checkbox" checked={campos.activo} onChange={(e) => cambiar("activo", e.target.checked)} />
            Hace actividad física
          </label>
          <p className="ayuda" style={{ marginTop: 0 }}>
            No se piden sexo, glucosa, tabaco ni alcohol: en este dataset su efecto es casi nulo o aparece al revés de lo que dice la
            medicina (ver el hallazgo en «Problema»).
          </p>
        </aside>

        <div className="columna">
          <div className={`tarjeta resultado${cargando ? " cargando" : ""}`} aria-live="polite">
            <p className="nota" style={{ marginBottom: 4 }}>Probabilidad estimada de enfermedad cardiovascular</p>
            <div className="probabilidad" style={{ color: res ? (res.probabilidad >= 0.5 ? "var(--rojo)" : "var(--verde)") : undefined }}>
              {res ? `${fmt(res.probabilidad * 100, 0)} %` : "–"}
            </div>
            <div className="veredicto">{res ? res.nivel : error ? "Revisa los datos" : "Calculando…"}</div>
            <div className="medidor"><i style={{ left: `${res ? res.probabilidad * 100 : 0}%`, opacity: res ? 1 : 0 }} /></div>
            <div className="escala"><span>0 %</span><span>50 %</span><span>100 %</span></div>
            {res && <p className="nota" style={{ marginTop: 10 }}>IMC calculado: {fmt(res.imc, 1)}</p>}
            {error && !res && (
              <div className="alerta error" style={{ textAlign: "left", marginTop: 12 }} role="alert">
                <p>{error}</p>
                {error.startsWith("No se pudo conectar") && <p>Enciende el backend con <code>uvicorn main:app --reload</code> en la carpeta <code>backend</code>.</p>}
              </div>
            )}
            {res && (
              <div className="aportes">
                <p className="nota" style={{ marginBottom: 6 }}>Qué mueve el riesgo respecto al paciente promedio (aporte al logit)</p>
                {aportes.length ? (
                  <div className="barras">
                    {aportes.map((a) => (
                      <div className="barra" key={a.variable}>
                        <span>{NOMBRES[a.variable] ?? a.nombre}</span>
                        <div className="pista"><div className={`relleno ${a.aporte < 0 ? "verde" : "rojo"}`} style={{ width: `${(Math.abs(a.aporte) / maxAporte) * 100}%` }} /></div>
                        <span className="v">{a.aporte > 0 ? "+" : "−"}{fmt(Math.abs(a.aporte), 2)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="nota">Este paciente está muy cerca del promedio en todo.</p>
                )}
                <p className="nota" style={{ marginTop: 8 }}>Rojo: sube el riesgo · verde: lo baja. Aporte = coeficiente × valor estandarizado.</p>
              </div>
            )}
          </div>

          {res && (
            <details className="tarjeta">
              <summary style={{ cursor: "pointer", fontWeight: 600, color: "var(--tinta)" }}>Ver la respuesta JSON de la API</summary>
              <p className="nota" style={{ marginTop: 8 }}>POST {API_URL}/api/predecir</p>
              <pre className="json">{JSON.stringify(res, null, 2)}</pre>
            </details>
          )}

          <details className="tarjeta">
            <summary style={{ cursor: "pointer", fontWeight: 600, color: "var(--tinta)" }}>Probar el modelo final (12 variables)</summary>
            <p style={{ marginTop: 10 }}>
              La API también sirve <code>modelo_final.joblib</code>, el Gradient Boosting ajustado con simulated annealing, que usa las 12
              variables y decide con el umbral del criterio de éxito ({fmt(R.th_rec80, 2)}). Usa los datos de la izquierda y estos cuatro más:
            </p>
            <div className="g4">
              <label className="campo"><span>Sexo</span>
                <select value={extras.sexo} onChange={(e) => { setExtras({ ...extras, sexo: e.target.value as "mujer" | "hombre" }); setResFinal(null); }}>
                  <option value="mujer">Mujer</option><option value="hombre">Hombre</option>
                </select>
              </label>
              <label className="campo"><span>Glucosa</span>
                <select value={extras.glucosa} onChange={(e) => { setExtras({ ...extras, glucosa: e.target.value as "1" | "2" | "3" }); setResFinal(null); }}>
                  <option value="1">Normal</option><option value="2">Elevada</option><option value="3">Muy elevada</option>
                </select>
              </label>
              <label className="casilla" style={{ alignSelf: "end" }}>
                <input type="checkbox" checked={extras.fuma} onChange={(e) => { setExtras({ ...extras, fuma: e.target.checked }); setResFinal(null); }} /> Fuma
              </label>
              <label className="casilla" style={{ alignSelf: "end" }}>
                <input type="checkbox" checked={extras.alcohol} onChange={(e) => { setExtras({ ...extras, alcohol: e.target.checked }); setResFinal(null); }} /> Consume alcohol
              </label>
            </div>
            <button type="button" className="btn primario" disabled={!paciente || cargandoFinal} onClick={calcularFinal}>
              {cargandoFinal ? "Calculando…" : "Calcular con el modelo final"}
            </button>
            {errorFinal && <div className="alerta error" style={{ marginTop: 12 }}>{errorFinal}</div>}
            {resFinal && (
              <div className="g2" style={{ marginTop: 14 }}>
                <div className="kpi">
                  <div className="etiqueta">Probabilidad (modelo final)</div>
                  <div className={`valor ${resFinal.positivo ? "rojo" : "verde"}`}>{pct(resFinal.probabilidad, 0)}</div>
                  <div className="pie-kpi">umbral {fmt(resFinal.umbral, 2)} → <strong>{resFinal.decision}</strong></div>
                </div>
                <p className="nota" style={{ margin: 0 }}>{resFinal.nota}</p>
              </div>
            )}
          </details>
        </div>
      </div>
    </>
  );
}
