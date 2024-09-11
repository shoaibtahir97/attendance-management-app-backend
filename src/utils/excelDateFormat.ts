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

export default parseExcelDate;
