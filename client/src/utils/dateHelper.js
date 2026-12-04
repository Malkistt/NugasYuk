export const getSystemDateIndonesian = () => {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
};

export const calculateWeeklyPertemuan = (
  startDate,
  totalPertemuan = 16,
  fallbackPertemuan = 1
) => {
  if (!startDate) {
    return Math.min(totalPertemuan, Math.max(1, fallbackPertemuan));
  }
  const start = new Date(startDate);
  if (isNaN(start.getTime())) {
    return Math.min(totalPertemuan, Math.max(1, fallbackPertemuan));
  }
  const diffDays = Math.floor((Date.now() - start.getTime()) / (1000 * 60 * 60 * 24));
  const weeksPassed = Math.max(0, Math.floor(diffDays / 7));
  return Math.min(totalPertemuan, Math.max(1, 1 + weeksPassed));
};
