import type { Metadata } from "next";
import VistaPredictor from "./Vista";

export const metadata: Metadata = { title: "Predictor de riesgo" };

export default function Pagina() {
  return <VistaPredictor />;
}
