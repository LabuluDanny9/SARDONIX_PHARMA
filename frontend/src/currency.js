/**
 * Devise affichée dans l’application : franc congolais (FC), pas £ ni €.
 */
export const CURRENCY_SYMBOL = "FC";

/**
 * @param {unknown} value
 * @param {{ minimumFractionDigits?: number; maximumFractionDigits?: number }} [options]
 */
export function formatFc(value, options = {}) {
  const v = Number(value);
  if (!Number.isFinite(v)) return "—";
  const minimumFractionDigits = options.minimumFractionDigits ?? 2;
  const maximumFractionDigits = options.maximumFractionDigits ?? 2;
  return `${v.toLocaleString("fr-FR", { minimumFractionDigits, maximumFractionDigits })} ${CURRENCY_SYMBOL}`;
}
