import type {
  EvaluacionUmbral,
  Paciente,
  PacienteCompleto,
  Prediccion,
  PrediccionFinal,
  Resultados,
  ResultadoDescenso,
  Salud,
} from "./tipos";

// URL del backend FastAPI. Se define en .env.local (local) o en las variables de entorno de Vercel.
export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

export class ErrorApi extends Error {
  constructor(mensaje: string, public estado?: number) {
    super(mensaje);
    this.name = "ErrorApi";
  }
}

async function pedir<T>(ruta: string, opciones: RequestInit = {}, timeoutMs = 20000): Promise<T> {
  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), timeoutMs);
  let respuesta: Response;
  try {
    respuesta = await fetch(`${API_URL}${ruta}`, {
      ...opciones,
      headers: { "Content-Type": "application/json", ...(opciones.headers || {}) },
      signal: control.signal,
    });
  } catch (e) {
    const abortado = e instanceof DOMException && e.name === "AbortError";
    throw new ErrorApi(
      abortado
        ? "La API tardó demasiado en responder. Vuelve a intentarlo."
        : `No se pudo conectar con la API en ${API_URL}. ¿Está encendido el backend?`,
    );
  } finally {
    clearTimeout(temporizador);
  }

  if (!respuesta.ok) {
    let detalle = `La API respondió con el código ${respuesta.status}.`;
    try {
      const cuerpo = await respuesta.json();
      if (typeof cuerpo?.detail === "string") detalle = cuerpo.detail;
    } catch {
      /* la respuesta no era JSON */
    }
    throw new ErrorApi(detalle, respuesta.status);
  }
  return (await respuesta.json()) as T;
}

export const api = {
  salud: () => pedir<Salud>("/api/salud", {}, 30000),
  resultados: () => pedir<Resultados>("/api/resultados", {}, 30000),
  predecir: (p: Paciente) => pedir<Prediccion>("/api/predecir", { method: "POST", body: JSON.stringify(p) }),
  predecirFinal: (p: PacienteCompleto) =>
    pedir<PrediccionFinal>("/api/predecir/modelo-final", { method: "POST", body: JSON.stringify(p) }),
  umbral: (valor: number) => pedir<EvaluacionUmbral>(`/api/umbral?valor=${encodeURIComponent(valor)}`),
  descenso: (gamma: number, iteraciones: number) =>
    pedir<ResultadoDescenso>(
      "/api/descenso-gradiente",
      { method: "POST", body: JSON.stringify({ gamma, iteraciones }) },
      60000,
    ),
};
