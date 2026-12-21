export function formatPercent(value) {
  if (typeof value !== "number" || Number.isNaN(value)) return "--";
  return `${(value * 100).toFixed(2)}%`;
}

export function formatCollateral(value, unit = "ETH") {
  if (typeof value !== "number" || Number.isNaN(value)) return "--";
  return `${value.toFixed(5)} ${unit}`;
}

export function formatCollateralRange(range, unit = "ETH") {
  if (range === null || typeof range !== "object") return "--";
  const { low, high } = range;
  if (
    typeof low !== "number" ||
    Number.isNaN(low) ||
    typeof high !== "number" ||
    Number.isNaN(high)
  )
    return "--";
  return `${low.toFixed(5)} to ${high.toFixed(5)} ${unit}`;
}
