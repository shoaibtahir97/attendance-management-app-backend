import { format, isEqual } from "date-fns";

function getWeekDates(startDate: Date, endDate: Date, weekNumber: number) {
  const start = new Date(startDate);
  start.setDate(start.getDate() + (weekNumber - 1) * 7);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  return {
    start: format(start, "dd-MM-yyyy"),
    end:
      end > endDate ? format(endDate, "dd-MM-yyyy") : format(end, "dd-MM-yyyy"),
  };
}

// Function to identify break weeks
const getBreakWeeks = (semester: any, totalWeeks: number) => {
  const breakWeeks: { [key: number]: string } = {};

  if (!semester.breaks || semester.breaks.length === 0) {
    return breakWeeks;
  }

  const semesterStart = new Date(semester.startDate);

  semester.breaks.forEach((brk: any) => {
    const breakStart = new Date(brk.startDate);
    const breakEnd = new Date(brk.endDate);

    for (let week = 1; week <= totalWeeks; week++) {
      const weekStart = new Date(semesterStart);
      weekStart.setDate(weekStart.getDate() + (week - 1) * 7);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);

      if (weekStart <= breakEnd && weekEnd >= breakStart) {
        breakWeeks[week] =
          `${brk.reason} ${isEqual(new Date(brk.startDate), new Date(brk.endDate)) ? `${format(brk.startDate, "dd-MM-yyyy")} ` : `(${format(brk.startDate, "dd-MM-yyyy")} to ${format(brk.endDate, "dd-MM-yyyy")} )`}`;
      }
    }
  });

  return breakWeeks;
};

const usedNames = new Set<string>();

const generateSheetName = (
  courseName: string,
  semester: number,
  year: number,
  index: number
): string => {
  const baseName = `${courseName}-S${semester}-Y${year}-${index + 1}`;
  const cleanName = baseName.replace(/[\\\/\*\[\]\:\?]/g, "");

  let finalName = cleanName.substring(0, 31);
  let counter = 1;

  while (usedNames.has(finalName)) {
    const suffix = `-${counter++}`;
    const base = cleanName.substring(0, 31 - suffix.length);
    finalName = `${base}${suffix}`;
  }

  usedNames.add(finalName);
  return finalName;
};

export { generateSheetName, getBreakWeeks, getWeekDates };
