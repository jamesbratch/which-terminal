// Stable airline ids: "All Nippon Airways (ANA)" -> "all-nippon-airways". Same rule as the migration.
export function slugify(name) {
  return name
    .replace(/\s*\([^)]*\)/g, '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
