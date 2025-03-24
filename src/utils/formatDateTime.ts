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

const convertExcelTime = (excelTime: number): string => {
  const totalSeconds = Math.floor(excelTime * 24 * 60 * 60); // Convert Excel time to total seconds
  const hours = Math.floor(totalSeconds / 3600); // Get hours
  const minutes = Math.floor((totalSeconds % 3600) / 60); // Get minutes
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`; // Format to HH:mm
};

function getWeekNumber(date: Date, startDate: Date): number {
  const start = new Date(startDate).getTime();
  const currentDate = new Date(date).getTime();
  const diffInDays = Math.floor((currentDate - start) / (1000 * 60 * 60 * 24));
  return Math.floor(diffInDays / 7) + 1;
}

export { convertExcelTime, getWeekNumber, parseExcelDate };
