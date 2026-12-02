import Link from "next/link";

export default function NoEncontrado() {
  return (
    <div className="titulo-pagina" style={{ padding: "40px 0" }}>
      <p className="kicker">Error 404</p>
      <h1>No encontramos esta página</h1>
      <p className="bajada">Revisa la dirección o vuelve al inicio.</p>
      <div className="botones"><Link className="btn primario" href="/">Ir al inicio</Link></div>
    </div>
  );
}
