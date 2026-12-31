// Shared by the build and the browser, so the length of a current role stays
// right even when the site has not been rebuilt for a while.
export function duration(start, end, now = new Date()) {
  const months = (value) => {
    if (!value) return now.getFullYear() * 12 + now.getMonth();
    const [year, month] = value.split('-').map(Number);
    return year * 12 + month - 1;
  };
  // Counts both the first and last month, as LinkedIn does.
  const total = Math.max(1, months(end) - months(start) + 1);
  const unit = (n, name) => (n ? `${n} ${name}${n === 1 ? '' : 's'}` : '');
  return [unit(Math.floor(total / 12), 'year'), unit(total % 12, 'month')].filter(Boolean).join(' ');
}
