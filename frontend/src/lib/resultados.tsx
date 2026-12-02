"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import respaldo from "@/data/resultados.json";
import { api } from "./api";
import type { Modelo, Resultados, Salud } from "./tipos";

// Copia de respaldo: la web se ve completa aunque el backend no esté disponible.
const LOCAL = respaldo as unknown as Resultados;

export type EstadoApi = "verificando" | "conectada" | "sin-conexion";

interface ContextoResultados {
  R: Resultados;
  fuente: "api" | "respaldo";
  estadoApi: EstadoApi;
  salud?: Salud;
  error?: string;
  reintentar: () => void;
}

const Contexto = createContext<ContextoResultados | null>(null);

export function ProveedorResultados({ children }: { children: ReactNode }) {
  const [R, setR] = useState<Resultados>(LOCAL);
  const [fuente, setFuente] = useState<"api" | "respaldo">("respaldo");
  const [estadoApi, setEstadoApi] = useState<EstadoApi>("verificando");
  const [salud, setSalud] = useState<Salud>();
  const [error, setError] = useState<string>();

  const cargar = useCallback(async () => {
    setEstadoApi("verificando");
    try {
      const [s, r] = await Promise.all([api.salud(), api.resultados()]);
      setSalud(s);
      setR(r);
      setFuente("api");
      setEstadoApi("conectada");
      setError(undefined);
    } catch (e) {
      setEstadoApi("sin-conexion");
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const valor = useMemo(
    () => ({ R, fuente, estadoApi, salud, error, reintentar: cargar }),
    [R, fuente, estadoApi, salud, error, cargar],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useResultados(): ContextoResultados {
  const ctx = useContext(Contexto);
  if (!ctx) throw new Error("useResultados debe usarse dentro de <ProveedorResultados>");
  return ctx;
}

// Atajos que usan varias pantallas
export function derivados(R: Resultados) {
  const porNombre = (n: string) => R.models.find((m) => m.name === n) as Modelo;
  const final = porNombre(R.final);
  return {
    porNombre,
    final,
    lr: porNombre("Regresión logística"),
    rf: porNombre("Random Forest"),
    rfAjustado: porNombre("Random Forest ajustado (Grid)"),
    gb: porNombre("Gradient Boosting"),
    gbAjustado: porNombre("Gradient Boosting ajustado (SA)"),
    eliminados: R.raw_rows - R.clean_rows,
  };
}
