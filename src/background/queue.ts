// Serial promise queue. Storage writes are read-modify-write, so two running at once can lose
// one; queueing every write makes the background the single, ordered writer.
//
// A task must never enqueue on its own queue: it would wait on itself forever.

export type Queue = <T>(task: () => Promise<T>) => Promise<T>;

export function createQueue(): Queue {
  let tail: Promise<unknown> = Promise.resolve();
  return (task) => {
    const run = tail.then(task);
    // A failed task rejects for its caller but must not stall the tasks behind it.
    tail = run.catch(() => undefined);
    return run;
  };
}

/** Every storage write in the background (commands, captured shares, install) runs through this. */
export const enqueueWrite: Queue = createQueue();
