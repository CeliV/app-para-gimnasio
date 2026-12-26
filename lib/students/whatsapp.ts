// Devuelve el número en formato wa.me o null si no se puede armar.
// Acepta celulares argentinos (código de área + número) o internacionales con "+".
export function whatsappNumber(phone: string): string | null {
  const raw = phone.trim();
  if (!/^\+?[\d\s()-]+$/.test(raw)) return null;
  let digits = raw.replace(/\D/g, "");

  if (raw.startsWith("+") && !digits.startsWith("54")) {
    return digits.length >= 8 && digits.length <= 15 ? digits : null;
  }
  if (digits.startsWith("54")) digits = digits.slice(2).replace(/^9/, "");
  digits = digits.replace(/^0/, "");
  return digits.length === 10 ? `549${digits}` : null;
}

export function whatsappUrl(phone: string | null, firstName: string): string | null {
  const number = phone ? whatsappNumber(phone) : null;
  if (!number) return null;
  const text = `¡Hola ${firstName}! Te escribimos de Habitus Gym.`;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
