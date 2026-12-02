"use client";

import { API_URL } from "@/lib/api";
import { EQUIPO } from "@/lib/equipo";
import { useResultados } from "@/lib/resultados";

export default function Pie() {
  const { estadoApi, reintentar } = useResultados();
  const punto = estadoApi === "conectada" ? "ok" : estadoApi === "sin-conexion" ? "mal" : "espera";
  const texto =
    estadoApi === "conectada"
      ? "API conectada"
      : estadoApi === "sin-conexion"
        ? "API sin conexión: se muestran los resultados guardados"
        : "Conectando con la API…";
  return (
    <footer className="pie">
      <div className="contenedor">
        <p>
          UNMSM · FISI · {EQUIPO.curso} · {EQUIPO.grupo} · {EQUIPO.semestre}
        </p>
        <p className="estado-api" role="status">
          <span className={`punto ${punto}`} aria-hidden="true" />
          {texto} ·{" "}
          <a href={`${API_URL}/docs`} target="_blank" rel="noreferrer">
            documentación de la API
          </a>
          {estadoApi === "sin-conexion" && (
            <>
              {" · "}
              <button type="button" className="enlace-boton" onClick={reintentar}>
                reintentar
              </button>
            </>
          )}
        </p>
        <p>Datos: Cardiovascular Disease dataset (Kaggle, S. Ulianova). Ejercicio académico: no es una herramienta de diagnóstico médico.</p>
      </div>
    </footer>
  );
}
