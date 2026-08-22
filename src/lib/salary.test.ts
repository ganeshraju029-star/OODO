import { describe, expect, it } from "vitest";
import {
  buildLoginId,
  companyPrefix,
  componentAmount,
  componentsTotal,
  DEFAULT_COMPONENTS,
  deductionsMonthly,
  extraMinutes,
  grossAnnual,
  netAnnual,
  netMonthly,
  pfEmployeeMonthly,
  pfEmployerMonthly,
  scheduledMinutes,
} from "./salary";
import type { SalaryInfo } from "./types";

const salary = (over: Partial<SalaryInfo> = {}): SalaryInfo => ({
  wageType: "Fixed wage",
  monthlyWage: 50000,
  workingDaysPerWeek: 5,
  breakHoursPerDay: 1,
  components: DEFAULT_COMPONENTS.map((c) => ({ ...c })),
  pfEmployeePercent: 12,
  pfEmployerPercent: 12,
  professionalTaxMonthly: 200,
  ...over,
});

describe("company prefix", () => {
  it("takes the first letter of each of the first two words", () => {
    expect(companyPrefix("Odoo India")).toBe("OI");
    expect(companyPrefix("Dayflow India")).toBe("DI");
  });

  it("falls back to the first two letters of a single word", () => {
    expect(companyPrefix("Dayflow")).toBe("DA");
  });
});

describe("Login ID generation", () => {
  it("matches the reference's worked example exactly", () => {
    expect(buildLoginId("OI", "John Doe", 2022, 1)).toBe("OIJODO20220001");
  });

  it("pads the serial to four digits", () => {
    expect(buildLoginId("OI", "Jane Roe", 2024, 42)).toBe("OIJARO20240042");
  });

  it("copes with a single-word name", () => {
    expect(buildLoginId("OI", "Madonna", 2020, 1)).toBe("OIMAMA20200001");
  });
});

describe("salary components", () => {
  it("computes each component as a percentage of the monthly wage", () => {
    const s = salary();
    expect(componentAmount(s, "basic")).toBe(25000); // 50% of 50,000
    expect(componentAmount(s, "hra")).toBe(12500); // 25% of 50,000
  });

  it("sums the components back close to the wage", () => {
    const s = salary();
    expect(componentsTotal(s)).toBeCloseTo(s.monthlyWage, -1);
  });

  it("returns zero for an unknown component key", () => {
    expect(componentAmount(salary(), "nonexistent")).toBe(0);
  });
});

describe("PF and deductions", () => {
  it("levies PF on the Basic component alone, not the whole wage", () => {
    const s = salary();
    const basic = componentAmount(s, "basic");
    expect(pfEmployeeMonthly(s)).toBe(Math.round((basic * 12) / 100));
    expect(pfEmployerMonthly(s)).toBe(Math.round((basic * 12) / 100));
  });

  it("deducts employee PF and professional tax, not the employer's share", () => {
    const s = salary();
    expect(deductionsMonthly(s)).toBe(pfEmployeeMonthly(s) + s.professionalTaxMonthly);
    expect(netMonthly(s)).toBe(s.monthlyWage - deductionsMonthly(s));
  });

  it("annualises cleanly", () => {
    const s = salary();
    expect(grossAnnual(s)).toBe(s.monthlyWage * 12);
    expect(netAnnual(s)).toBe(netMonthly(s) * 12);
  });
});

describe("scheduled and extra hours", () => {
  it("derives an 8-hour day minus the break", () => {
    expect(scheduledMinutes(salary({ breakHoursPerDay: 1 }))).toBe(7 * 60);
    expect(scheduledMinutes(salary({ breakHoursPerDay: 0 }))).toBe(8 * 60);
  });

  it("floors the scheduled day at an hour even with a long break", () => {
    expect(scheduledMinutes(salary({ breakHoursPerDay: 10 }))).toBe(60);
  });

  it("counts only minutes worked beyond the scheduled day", () => {
    const s = salary({ breakHoursPerDay: 1 }); // 7h scheduled
    expect(extraMinutes(6 * 60, s)).toBe(0);
    expect(extraMinutes(7 * 60, s)).toBe(0);
    expect(extraMinutes(8 * 60, s)).toBe(60);
  });
});
