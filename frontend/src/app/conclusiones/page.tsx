import type { Metadata } from "next";
import VistaConclusiones from "./Vista";

export const metadata: Metadata = { title: "Conclusiones y equipo" };

export default function Pagina() {
  return <VistaConclusiones />;
}
