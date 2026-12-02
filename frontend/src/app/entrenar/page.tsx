import type { Metadata } from "next";
import VistaEntrenar from "./Vista";

export const metadata: Metadata = { title: "Entrenar con gradiente descendente" };

export default function Pagina() {
  return <VistaEntrenar />;
}
