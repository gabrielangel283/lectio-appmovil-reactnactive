export function validateNotePage(value: string, totalPages: number): true | string {
  const page = value.trim();
  const number = Number(page);
  return !page || (/^\d+$/.test(page) && Number.isInteger(number) && number >= 1 && number <= totalPages)
    ? true
    : `Ingresa una página entre 1 y ${totalPages}.`;
}
