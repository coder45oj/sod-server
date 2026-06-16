export const MAX_REASONABLE_AGE = 120;
export const MIN_STUDENT_AGE = 15;
export const MAX_FUTURE_YEARS = 5;
export const MAX_SESSION_SPAN = 10;

export const isReasonableDateOfBirth = (value: string): boolean => {
  const date = new Date(value);
  if (isNaN(date.getTime())) return false;
  const now = Date.now();
  if (date.getTime() >= now) return false;
  const ageMs = now - date.getTime();
  const ageYears = ageMs / (365.25 * 24 * 60 * 60 * 1000);
  return ageYears >= MIN_STUDENT_AGE && ageYears <= MAX_REASONABLE_AGE;
};

export const isReasonableBirthday = (value: string): boolean => {
  const date = new Date(value);
  if (isNaN(date.getTime())) return false;
  const now = Date.now();
  if (date.getTime() >= now) return false;
  const ageMs = now - date.getTime();
  const ageYears = ageMs / (365.25 * 24 * 60 * 60 * 1000);
  return ageYears <= MAX_REASONABLE_AGE;
};

export const isReasonableYear = (value: number): boolean => {
  const currentYear = new Date().getFullYear();
  return value >= 1900 && value <= currentYear + MAX_FUTURE_YEARS;
};

export const isReasonableSessionRange = (startYear: number, endYear: number): boolean => {
  if (endYear <= startYear) return false;
  if (endYear - startYear > MAX_SESSION_SPAN) return false;
  return true;
};
