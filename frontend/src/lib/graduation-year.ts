export const MIN_GRADUATION_YEAR = 2013;

export const getMaxGraduationYear = () => new Date().getFullYear() + 6;

export const isGraduationYearInput = (value: string) =>
  value === '' || /^\d{0,4}$/.test(value);

export const validateGraduationYear = (value: string) => {
  const normalizedValue = value.trim();
  if (!normalizedValue) {
    return null;
  }

  if (!/^\d{4}$/.test(normalizedValue)) {
    return 'Graduation year must be a 4-digit number.';
  }

  const graduationYear = Number(normalizedValue);
  const maxGraduationYear = getMaxGraduationYear();

  if (
    graduationYear < MIN_GRADUATION_YEAR ||
    graduationYear > maxGraduationYear
  ) {
    return `Graduation year must be between ${MIN_GRADUATION_YEAR} and ${maxGraduationYear}.`;
  }

  return null;
};
