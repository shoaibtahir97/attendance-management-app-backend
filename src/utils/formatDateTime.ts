const parseExcelDate = (value: any): Date | null => {
  if (typeof value === "number") {
    // Excel stores dates as the number of days since January 1, 1900
    const excelEpoch = new Date(1900, 0, 1);
    const date = new Date(
      excelEpoch.getTime() + (value - 2) * 24 * 60 * 60 * 1000
    ); // Adjust for Excel's leap year bug
    return date;
  } else if (typeof value === "string" && !isNaN(Date.parse(value))) {
    // If it's a string that can be parsed into a valid date
    return new Date(value);
  } else {
    // Invalid date
    return null;
  }
};

const TIME_STRING_REGEX = /^([01]?\d|2[0-3]):([0-5]\d)$/;

const formatHoursMinutes = (hours: number, minutes: number): string =>
  `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;

/**
 * Normalises a timetable time cell to "HH:mm".
 * Accepts an Excel time serial (fraction of a day, e.g. 0.395833 -> "09:30")
 * or a text value such as "09:30" / "9:30".
 * Returns null when the value is not a valid time of day.
 */
const convertExcelTime = (value: unknown): string | null => {
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value < 0 || value >= 1) return null;
    // Round to the nearest minute; flooring seconds turns 09:30 into 09:29
    // because of floating point error in the Excel fraction.
    const totalMinutes = Math.round(value * 24 * 60);
    if (totalMinutes >= 24 * 60) return null;
    return formatHoursMinutes(Math.floor(totalMinutes / 60), totalMinutes % 60);
  }

  if (typeof value === "string") {
    const match = TIME_STRING_REGEX.exec(value.trim());
    if (!match) return null;
    return formatHoursMinutes(Number(match[1]), Number(match[2]));
  }

  return null;
};

function getWeekNumber(date: Date, startDate: Date): number {
  const start = new Date(startDate).getTime();
  const currentDate = new Date(date).getTime();
  const diffInDays = Math.floor((currentDate - start) / (1000 * 60 * 60 * 24));
  return Math.floor(diffInDays / 7) + 1;
}

export { convertExcelTime, getWeekNumber, parseExcelDate };
