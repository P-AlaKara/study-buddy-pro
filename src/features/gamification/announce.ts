// Browser side of a reward: a short toast, and a signal for the app shell to
// reload the profile so XP, level and streak update at once (the level-up and
// badge celebrations follow from that reload and the badge poll).
import { notify } from "@/lib/notify";
import { isNewsworthy, rewardHeadline, type Reward } from "./reward";

export const REWARD_EVENT = "jua:reward";

export function announceReward(reward: Reward | null | undefined): void {
  if (typeof window === "undefined" || !isNewsworthy(reward)) return;
  const badges = reward.newBadges.map((badge) => `${badge.icon} ${badge.name}`).join(", ");
  notify.success(rewardHeadline(reward), {
    ...(badges ? { description: `Badge unlocked: ${badges}` } : {}),
  });
  window.dispatchEvent(new CustomEvent(REWARD_EVENT));
}

/** Subscribe to rewards (the app shell refreshes the profile). */
export function onReward(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(REWARD_EVENT, listener);
  return () => window.removeEventListener(REWARD_EVENT, listener);
}
