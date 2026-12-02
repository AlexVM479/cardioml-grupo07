"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const RUTAS = [
  { href: "/problema", texto: "Problema" },
  { href: "/modelos", texto: "Modelos" },
  { href: "/entrenar", texto: "Entrenar" },
  { href: "/umbral", texto: "Umbral" },
  { href: "/predictor", texto: "Predictor" },
  { href: "/conclusiones", texto: "Conclusiones" },
];

export default function Encabezado() {
  const ruta = usePathname();
  return (
    <header className="cabecera">
      <div className="contenedor">
        <Link href="/" className="marca" aria-label="CardioML, inicio">
          <span className="logo" aria-hidden="true">3</span>
          <span className="marca-texto">
            Machine learning para el ODS 3:
            <br />
            Salud y bienestar
          </span>
        </Link>
        <nav className="nav" aria-label="Pantallas">
          {RUTAS.map((r) => (
            <Link key={r.href} href={r.href} className={ruta === r.href ? "activo" : undefined} aria-current={ruta === r.href ? "page" : undefined}>
              {r.texto}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
