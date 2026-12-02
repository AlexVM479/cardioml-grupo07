import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "./globals.css";
import Encabezado from "@/components/Encabezado";
import Pie from "@/components/Pie";
import { ProveedorResultados } from "@/lib/resultados";

export const metadata: Metadata = {
  title: { default: "CardioML · Machine learning para el ODS 3", template: "%s · CardioML" },
  description:
    "Predicción del riesgo de enfermedad cardiovascular con machine learning. Grupo 07 · Sistemas Inteligentes · UNMSM-FISI · 2026-II.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="es">
      <body>
        <ProveedorResultados>
          <Encabezado />
          <main>
            <div className="contenedor">{children}</div>
          </main>
          <Pie />
        </ProveedorResultados>
      </body>
    </html>
  );
}
