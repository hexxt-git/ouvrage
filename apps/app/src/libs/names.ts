import type { Person } from "@ouvrage/shared";

/** People's names in a sentence: "Amina, Karim and Lina". */
export const namesOf = (people: Person[], locale: string | undefined) =>
    new Intl.ListFormat(locale).format(people.map(({ name }) => name));
