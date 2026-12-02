// Estructura de resultados.json (generado por ml/entrenar.py y servido por /api/resultados)

export type FilaTasa = [string, number];

export interface Modelo {
  name: string;
  accuracy: number;
  precision: number;
  recall: number;
  specificity: number;
  f1: number;
  auc: number;
  train_acc: number;
  cv_acc: number;
  cv_acc_sd: number;
  cv_f1: number;
  cv_auc: number;
  cv_auc_sd: number;
  cm: [[number, number], [number, number]];
  roc: [number, number][];
  secs: number;
  tuned?: boolean;
}

export interface Habito {
  n: number;
  rate: number;
  age: number;
  men: number;
}

export interface Grupo {
  n: number;
  age: number;
  imc: number;
  ap_hi: number;
  ap_lo: number;
  chol: number;
  gluc: number;
  rate: number;
}

// [iteración, AUC del candidato, AUC actual, mejor AUC, temperatura, aceptado, aceptó uno peor]
export type PasoSA = [number, number, number, number, number, boolean, boolean];

export interface Resultados {
  raw_rows: number;
  raw_cols: number;
  raw_stats: Record<string, { min: number; max: number }>;
  height_by_gender: number[];
  dupes: number;
  missing: number;
  clean_steps: [string, number][];
  clean_rows: number;
  class_balance: number[];
  by_age: FilaTasa[];
  by_bp: FilaTasa[];
  by_imc: FilaTasa[];
  by_chol: [number, number][];
  corr: Record<string, number>;
  habits: { smoke: Habito[]; alco: Habito[] };
  split: [number, number];
  grid: [number, number, number][];
  grid_best: { n_estimators: number; max_depth: number; auc: number };
  sa: {
    trace: PasoSA[];
    best: Record<string, number>;
    best_auc: number;
    start_auc: number;
    start: Record<string, number>;
    default_auc: number;
    T0: number;
    alpha: number;
    evals: number;
    space_size: number;
  };
  models: Modelo[];
  final: string;
  thresholds: [number, number, number, number, number][]; // [umbral, VN, FP, FN, VP]
  th_f2: number;
  th_rec80: number;
  importance: [string, number][];
  lr: { feats: string[]; mean: number[]; scale: number[]; coef: number[]; intercept: number; auc: number; acc: number };
  gd: Record<string, number[]>;
  gd_w: number[];
  sk_w: number[];
  elbow: [number, number][];
  silhouette: [number, number][];
  clusters: Grupo[];
  scatter: [number, number, number][];
}

// ---------- Respuestas de la API ----------
export interface Salud {
  estado: string;
  version: string;
  modelo_final: { nombre: string; umbral: number; variables: string[]; parametros: Record<string, number> | null };
  predictor: { nombre: string; variables: string[]; auc_prueba: number };
  n_prueba: number;
  n_entrenamiento: number;
  sklearn_instalado: string;
  sklearn_entrenamiento: string | null;
  versiones_coinciden: boolean;
}

export interface Paciente {
  edad: number;
  altura: number;
  peso: number;
  sistolica: number;
  diastolica: number;
  colesterol: 1 | 2 | 3;
  activo: boolean;
}

export interface PacienteCompleto extends Paciente {
  sexo: "mujer" | "hombre";
  glucosa: 1 | 2 | 3;
  fuma: boolean;
  alcohol: boolean;
}

export interface Aporte {
  variable: string;
  nombre: string;
  valor: number;
  z: number;
  aporte: number;
}

export interface Prediccion {
  probabilidad: number;
  clase: number;
  nivel: string;
  imc: number;
  logit_base: number;
  aportes: Aporte[];
  modelo: string;
  auc_prueba: number;
  aviso: string;
}

export interface PrediccionFinal {
  probabilidad: number;
  umbral: number;
  positivo: boolean;
  decision: string;
  imc: number;
  modelo: string;
  nota: string;
  aviso: string;
}

export interface EvaluacionUmbral {
  umbral: number;
  vp: number;
  fp: number;
  fn: number;
  vn: number;
  sensibilidad: number;
  especificidad: number;
  precision: number;
  exactitud: number;
  f1: number;
  tasa_falsos_positivos: number;
  cumple_criterio: boolean;
  n_prueba: number;
  modelo: string;
}

export interface ResultadoDescenso {
  gamma: number;
  iteraciones: number;
  perdidas: number[];
  perdida_final: number;
  variables: string[];
  pesos: number[];
  pesos_sklearn: number[];
  diferencia_maxima: number;
  auc_prueba: number;
  exactitud_prueba: number;
  estado: "convergió" | "sigue bajando" | "oscila" | "diverge";
  tiempo_ms: number;
  n_entrenamiento: number;
}
