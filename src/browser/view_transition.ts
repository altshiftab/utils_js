// The transition running, if any: what a page's own top-layer content -- a modal dialog -- waits for.
// While one runs, the snapshots it cross-fades are painted above the top layer, so a dialog put up
// then has its backdrop dim the page beneath the snapshots while they stay bright on top of it, until
// the transition ends and the live page shows dimmed: a shimmer from light to grey.
let running: Promise<unknown> | null = null;

export async function updateWithViewTransition(update: () => unknown) {
    if (!("startViewTransition" in document) || matchMedia("(prefers-reduced-motion: reduce)").matches)
        return void await update();

    const transition = document.startViewTransition(async () => void await update());
    // A transition's end is its own: one skipped or failed has ended all the same, and its failure is
    // the update's, which updateCallbackDone reports.
    const finished = Promise.resolve(transition.finished).catch(() => undefined);
    running = finished;
    void finished.then(() => {
        if (running === finished)
            running = null;
    });

    await transition.updateCallbackDone;
}

// viewTransitionSettled resolves once no view transition started here is running: at once where none
// is, and otherwise once the one running has ended, however it ended. Something put in the top layer,
// as a modal dialog is, waits for it, so as to be shown over the live page rather than beneath the
// snapshots the transition paints above everything.
export async function viewTransitionSettled(): Promise<void> {
    while (running !== null)
        await running;
}
