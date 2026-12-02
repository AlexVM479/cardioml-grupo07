import type { Metadata } from "next";
import VistaModelos from "./Vista";

export const metadata: Metadata = { title: "Modelos y corridas" };

export default function Pagina() {
  return <VistaModelos />;
}
