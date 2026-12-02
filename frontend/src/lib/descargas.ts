// Descarga de tablas en CSV y de gráficos SVG en PNG (como en la web del proyecto de AG)

function descargarBlob(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function descargarCSV(nombre: string, encabezados: string[], filas: (string | number)[][]) {
  const celda = (v: string | number) => {
    const t = String(v);
    return /[",\n;]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const texto = [encabezados, ...filas].map((f) => f.map(celda).join(",")).join("\r\n");
  // BOM para que Excel reconozca las tildes
  descargarBlob(new Blob(["﻿" + texto], { type: "text/csv;charset=utf-8" }), nombre);
}

export async function descargarPNG(svg: SVGSVGElement, nombre: string, escala = 2) {
  const vb = svg.viewBox.baseVal;
  const ancho = vb && vb.width ? vb.width : svg.clientWidth;
  const alto = vb && vb.height ? vb.height : svg.clientHeight;
  const copia = svg.cloneNode(true) as SVGSVGElement;
  copia.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copia.setAttribute("width", String(ancho));
  copia.setAttribute("height", String(alto));
  const fondo = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  fondo.setAttribute("width", "100%");
  fondo.setAttribute("height", "100%");
  fondo.setAttribute("fill", "#ffffff");
  copia.insertBefore(fondo, copia.firstChild);

  const datos = new XMLSerializer().serializeToString(copia);
  const url = URL.createObjectURL(new Blob([datos], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const img = new Image();
    await new Promise<void>((ok, falla) => {
      img.onload = () => ok();
      img.onerror = () => falla(new Error("No se pudo generar la imagen"));
      img.src = url;
    });
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(ancho * escala);
    lienzo.height = Math.round(alto * escala);
    const ctx = lienzo.getContext("2d");
    if (!ctx) return;
    ctx.scale(escala, escala);
    ctx.drawImage(img, 0, 0, ancho, alto);
    const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, "image/png"));
    if (blob) descargarBlob(blob, nombre);
  } finally {
    URL.revokeObjectURL(url);
  }
}
