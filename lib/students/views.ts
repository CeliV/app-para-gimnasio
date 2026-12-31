export const NEW_DAYS = 30;

export const VIEWS = {
  todos: "Historial completo",
  activos: "Activos",
  vencidos: "Cuotas vencidas",
  nuevos: "Nuevos",
  interesados: "Interesados y pruebas",
  ausentados: "Ausentados",
} as const;

export type View = keyof typeof VIEWS;

export function parseView(value: unknown): View {
  return typeof value === "string" && Object.hasOwn(VIEWS, value) ? (value as View) : "todos";
}

export function messageFor(view: View, firstName: string): string {
  if (view === "ausentados") {
    return `¡Hola ${firstName}! Hace un tiempo que no te vemos por Habitus Gym. ¿Cómo estás? Te esperamos.`;
  }
  if (view === "vencidos") {
    return `¡Hola ${firstName}! Te escribimos de Habitus Gym: tu cuota está vencida.`;
  }
  return `¡Hola ${firstName}! Te escribimos de Habitus Gym.`;
}
