// Un filtro "or" de PostgREST por cada palabra buscada (nombre, DNI o número de socio).
export function searchFilters(search: string): string[] {
  // Se quitan los caracteres con significado en los filtros.
  return search
    .replace(/[,()"\\%*_.:]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((term) => {
      const filters = [
        `first_name.ilike.%${term}%`,
        `last_name.ilike.%${term}%`,
        `document_number.ilike.%${term}%`,
      ];
      if (/^\d{1,9}$/.test(term)) filters.push(`member_number.eq.${term}`);
      return filters.join(",");
    });
}
