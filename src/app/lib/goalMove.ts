/**
 * goalMove.ts — moving a goal from the older Goals list into the current one.
 *
 * The store treats two goals with the same name and target as the same goal and keeps only one,
 * so a moved goal must be merged into any existing match rather than created alongside it.
 * Otherwise the new copy is dropped, its savings have nowhere to go, and the older copy is hidden.
 */
type BucketLike = { id: string; name: string; targetAmount: number; status: string };

const key = (name: string, target: unknown) => `${String(name ?? "").trim().toLowerCase()}|${Number(target) || 0}`;

/** The existing goal a moved goal should merge into, preferring one that is not archived. */
export function matchingBucket<T extends BucketLike>(buckets: T[], goal: { name: string; target: number }): T | undefined {
  const k = key(goal.name, goal.target);
  const matches = buckets.filter((b) => key(b.name, b.targetAmount) === k);
  return matches.find((b) => b.status !== "archived") ?? matches[0];
}
