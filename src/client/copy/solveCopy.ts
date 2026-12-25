import { MONTHS, WEEKDAYS } from "../../common/consts";

/** A calendar date or a puzzle. Only a hard puzzle has a weekday, and an easy puzzle has no month. */
interface NamedDay {
    month?: number;
    day: number;
    weekday?: number;
}

/** A date in words, such as "Feb 20". A hard puzzle has its weekday first: "Sat, Dec 5". An easy puzzle is "Day 5". */
export const formatDayName = (date: NamedDay): string => {
    if (date.month === undefined) {
        return `Day ${date.day}`;
    }
    const name = `${MONTHS[date.month]} ${date.day}`;
    return date.weekday === undefined ? name : `${WEEKDAYS[date.weekday]}, ${name}`;
};

/** A date in digits, DD/MM, without the weekday. An easy puzzle has no month, so it is "Day 5". */
export const formatShortDate = (date: NamedDay): string => (date.month === undefined
    ? formatDayName(date)
    : `${String(date.day).padStart(2, "0")}/${String(date.month + 1).padStart(2, "0")}`);

export const SOLVE_COPY = {
    solvedTitle: (date: NamedDay) => `${formatDayName(date)} solved`,
    playDate: (date: NamedDay) => `Play ${formatDayName(date)}`,
    /** Offers today's puzzle of the other mode. */
    playTodayIn: (modeLabel: string) => `Try today's ${modeLabel}`,
    solvedTodayNotice: "You've solved today's puzzle."
};
