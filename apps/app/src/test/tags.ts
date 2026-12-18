import type { Person, Tag, TagKind } from "@ouvrage/shared";
import { SAMPLE_PROJECTS } from "@ouvrage/shared/samples";

/** Finds who and what can be tagged among `people` and the sample projects. */
export const tagHandlers = (people: Person[]) => ({
    "tags.search": (input: unknown): Tag[] => {
        const { kind, query } = input as { kind: TagKind; query: string };
        const matches = (name: string) => name.toLowerCase().includes(query.toLowerCase());
        const found: Tag[] =
            kind === "people"
                ? people
                      .filter(({ name }) => matches(name))
                      .map(({ name, email }) => ({ type: "person", name, email }))
                : SAMPLE_PROJECTS.flatMap(({ id, name, client, documents }): Tag[] => [
                      ...(matches(name) ? [{ type: "project" as const, id, name, client }] : []),
                      ...documents
                          .filter(({ title }) => matches(title))
                          .map((document) => ({
                              type: "document" as const,
                              id: document.id,
                              title: document.title,
                              kind: document.kind,
                              project: { id, name },
                          })),
                  ]);
        return found.slice(0, 8);
    },
});
