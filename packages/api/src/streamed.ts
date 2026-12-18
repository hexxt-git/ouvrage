/** Yields what `run` emits as it comes, then returns what it resolves to. */
export async function* streamed<Event, Result>(
    run: (emit: (event: Event) => void) => Promise<Result>,
): AsyncGenerator<Event, Result> {
    const queue: Event[] = [];
    let wake = () => {};
    let finished = false;
    const result = run((event) => {
        queue.push(event);
        wake();
    });
    const settle = () => {
        finished = true;
        wake();
    };
    result.then(settle, settle);
    while (true) {
        while (queue.length) yield queue.shift()!;
        if (finished) return result;
        await new Promise<void>((resolve) => (wake = resolve));
    }
}
