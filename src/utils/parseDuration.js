export function parseDuration(input) {
  if (!input) return 12 * 60 * 60 * 1000; // 기본 12시간
  const match = input.match(/^(\d+)(s|m|h)$/);
  if (!match) return 12 * 60 * 60 * 1000;
  const value = parseInt(match[1]);
  const unit = match[2];
  if (unit === "s") return value * 1000;
  if (unit === "m") return value * 60 * 1000;
  if (unit === "h") return value * 60 * 60 * 1000;
  return 12 * 60 * 60 * 1000;
}
