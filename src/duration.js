// How long a finished role lasted. Current roles show no length, as it would go stale.
export function duration(start, end) {
  const months = (value) => {
    const [year, month] = value.split('-').map(Number);
    return year * 12 + month - 1;
  };
  // Counts both the first and last month, as LinkedIn does.
  const total = Math.max(1, months(end) - months(start) + 1);
  const unit = (n, name) => (n ? `${n} ${name}${n === 1 ? '' : 's'}` : '');
  return [unit(Math.floor(total / 12), 'year'), unit(total % 12, 'month')].filter(Boolean).join(' ');
}
