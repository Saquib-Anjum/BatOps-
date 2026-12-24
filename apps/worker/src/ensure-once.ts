export async function ensureOnce<T>(
  read: () => Promise<T | null>,
  claim: () => Promise<boolean>,
  create: () => Promise<void>,
  verify: (item: T) => boolean,
): Promise<T> {
  const reconcile = async (): Promise<T | null> => {
    const item = await read();
    if (item !== null && !verify(item)) {
      throw new Error("Item failed verification");
    }
    return item;
  };

  const existing = await reconcile();
  if (existing !== null) return existing;

  let claimed: boolean;
  try {
    claimed = await claim();
  } catch (error) {
    const recovered = await reconcile();
    if (recovered !== null) return recovered;
    throw error;
  }

  const current = await reconcile();
  if (current !== null) return current;

  if (!claimed) {
    throw new Error("Claim lost and no item found");
  }

  try {
    await create();
  } catch (error) {
    const recovered = await reconcile();
    if (recovered !== null) return recovered;
    throw error;
  }

  const created = await reconcile();
  if (created === null) {
    throw new Error("Creation completed but no item found");
  }
  return created;
}
