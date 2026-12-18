import { expect, test } from "vitest";
import { place, readMonth } from "./months";

test("reads a month the way people type it", () => {
    for (const text of ["3/2027", "2027-03", "Mar 2027", "march 2027"])
        expect(readMonth(text, "en"), text).toBe("2027-03");
    expect(readMonth("févr. 2027", "fr")).toBe("2027-02");
    expect(readMonth("aout 2027", "fr")).toBe("2027-08");
    for (const text of ["13/2027", "3/27", "ju 2027", "soon"])
        expect(readMonth(text, "en"), text).toBeUndefined();
});

test("a milestone pushes the others so they stay in order", () => {
    const months = ["2027-02", "2027-05", "2027-09"];
    expect(place(months, 0, "2027-06")).toEqual(["2027-06", "2027-06", "2027-09"]);
    expect(place(months, 2, "2027-01")).toEqual(["2027-01", "2027-01", "2027-01"]);
    expect(place(months, 1, "2027-06")).toEqual(["2027-02", "2027-06", "2027-09"]);
});
