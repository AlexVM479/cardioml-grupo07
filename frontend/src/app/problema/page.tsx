import type { Metadata } from "next";
import VistaProblema from "./Vista";

export const metadata: Metadata = { title: "Problema y datos" };

export default function Pagina() {
  return <VistaProblema />;
}
