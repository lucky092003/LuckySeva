type PollResult<T> = { value: T; error?: never } | { error: unknown; value?: never };

export function trackBookingPoll<T>(
  request: () => Promise<T>,
  update: (result: PollResult<T>) => boolean,
  intervalMs: number,
): () => void {
  let active = true;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const refresh = async () => {
    const result = await request().then<PollResult<T>, PollResult<T>>(
      (value) => ({ value }),
      (error: unknown) => ({ error }),
    );
    if (active && update(result)) timer = setTimeout(refresh, intervalMs);
  };

  void refresh();
  return () => {
    active = false;
    clearTimeout(timer);
  };
}
