import { describe, expect, it } from "vitest";
import {
  addDays,
  businessDays,
  diffDays,
  eachDate,
  fmtClock,
  fmtClock24,
  fmtDuration,
  fmtRange,
  isWeekend,
  isoDate,
  startOfWeek,
  weekDates,
} from "./time";

describe("dates stay in local time", () => {
  it("round-trips a date without drifting across the UTC boundary", () => {
    const d = new Date(2026, 0, 1, 0, 30);
    expect(isoDate(d)).toBe("2026-01-01");
  });

  it("adds and subtracts days across a month boundary", () => {
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2024-03-01", -1)).toBe("2024-02-29"); // leap year
  });

  it("measures the gap between two dates", () => {
    expect(diffDays("2026-04-01", "2026-04-08")).toBe(7);
    expect(diffDays("2026-04-08", "2026-04-01")).toBe(-7);
    expect(diffDays("2026-04-01", "2026-04-01")).toBe(0);
  });

  it("survives a spring-forward transition", () => {
    // Most of Europe moves the clock on the last Sunday of March.
    expect(diffDays("2026-03-28", "2026-03-30")).toBe(2);
    expect(addDays("2026-03-28", 2)).toBe("2026-03-30");
  });
});

describe("weeks start on Monday", () => {
  it("anchors a Sunday to the Monday before it, not the one after", () => {
    expect(startOfWeek("2026-04-19")).toBe("2026-04-13"); // Sunday
    expect(startOfWeek("2026-04-13")).toBe("2026-04-13"); // Monday
    expect(startOfWeek("2026-04-15")).toBe("2026-04-13"); // Wednesday
  });

  it("returns seven consecutive days", () => {
    const week = weekDates("2026-04-15");
    expect(week).toHaveLength(7);
    expect(week[0]).toBe("2026-04-13");
    expect(week[6]).toBe("2026-04-19");
  });
});

describe("business days", () => {
  it("counts both ends and skips the weekend", () => {
    // Mon 13 Apr 2026 to Fri 17 Apr 2026
    expect(businessDays("2026-04-13", "2026-04-17")).toBe(5);
    // Spanning a weekend: Fri to the following Mon
    expect(businessDays("2026-04-17", "2026-04-20")).toBe(2);
    // A single working day
    expect(businessDays("2026-04-15", "2026-04-15")).toBe(1);
  });

  it("is zero for a weekend-only range, so that request can't be filed", () => {
    expect(businessDays("2026-04-18", "2026-04-19")).toBe(0);
  });

  it("is zero when the range runs backwards", () => {
    expect(businessDays("2026-04-20", "2026-04-13")).toBe(0);
  });

  it("agrees with a day-by-day walk", () => {
    const days = eachDate("2026-04-01", "2026-04-30");
    expect(days.filter((d) => !isWeekend(d))).toHaveLength(
      businessDays("2026-04-01", "2026-04-30")
    );
  });
});

describe("clock formatting", () => {
  it("renders 12-hour time with the right meridiem", () => {
    expect(fmtClock(0)).toBe("12:00 AM");
    expect(fmtClock(9 * 60 + 4)).toBe("9:04 AM");
    expect(fmtClock(12 * 60)).toBe("12:00 PM");
    expect(fmtClock(17 * 60 + 30)).toBe("5:30 PM");
  });

  it("shows an em-dash placeholder rather than a fake time", () => {
    expect(fmtClock(null)).toBe("—:—");
    expect(fmtClock24(null)).toBe("--:--");
  });

  it("pads 24-hour times for the mono columns", () => {
    expect(fmtClock24(9 * 60 + 4)).toBe("09:04");
    expect(fmtClock24(21 * 60 + 40)).toBe("21:40");
  });

  it("renders durations as hours and padded minutes", () => {
    expect(fmtDuration(0)).toBe("0h 00m");
    expect(fmtDuration(null)).toBe("0h 00m");
    expect(fmtDuration(-30)).toBe("0h 00m");
    expect(fmtDuration(8 * 60 + 5)).toBe("8h 05m");
    expect(fmtDuration(505)).toBe("8h 25m");
  });
});

describe("date ranges read naturally", () => {
  it("collapses a single day", () => {
    expect(fmtRange("2026-04-15", "2026-04-15")).toBe("Apr 15, 2026");
  });

  it("collapses a range inside one month", () => {
    expect(fmtRange("2026-04-13", "2026-04-17")).toBe("Apr 13–17, 2026");
  });

  it("spells out a range that crosses months", () => {
    expect(fmtRange("2026-04-28", "2026-05-04")).toBe("Apr 28 – May 4, 2026");
  });
});
