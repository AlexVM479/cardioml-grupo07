// Números con coma decimal y espacio fino como separador de miles (estilo del informe): 68 523 · 0,801 · 73,4 %
export const fmt = (x: number, d = 0): string =>
  Number(x)
    .toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })
    .replace(/,/g, " ")
    .replace(".", ",");

export const pct = (x: number, d = 1): string => `${fmt(x * 100, d)} %`;

export const dec = (x: number, d = 3): string => fmt(x, d);

// Nombres legibles de las variables del dataset
export const NOMBRES: Record<string, string> = {
  ap_hi: "Sistólica",
  ap_lo: "Diastólica",
  age: "Edad",
  cholesterol: "Colesterol",
  imc: "IMC",
  weight: "Peso",
  height: "Altura",
  gluc: "Glucosa",
  active: "Actividad física",
  smoke: "Fuma",
  gender: "Sexo",
  alco: "Alcohol",
};
