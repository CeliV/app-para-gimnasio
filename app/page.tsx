export default function Page() {
  return (
    <main className="mx-auto max-w-xl space-y-6 p-6">
      <h1 className="t-h1">Sesión de entrenamiento</h1>
      <h2 className="t-h2">Año 2026 · Rutina A</h2>
      <h3 className="t-h3">Sentadilla con barra</h3>
      <p className="t-body">
        Texto de cuerpo para revisar tildes, ñ y signos: ¿cómo va el ejercicio?
      </p>
      <p className="t-secondary">Texto secundario, última vez hace 3 días.</p>
      <p className="t-label">Peso usado</p>
      <p className="t-dato-destacado">42,5 kg</p>
      <p className="t-dato">3 × 12 · 19:00 · $35.000</p>
      <button className="t-button min-h-12 rounded-md bg-primary px-6 text-primary-foreground">
        Guardar entrenamiento
      </button>
    </main>
  );
}