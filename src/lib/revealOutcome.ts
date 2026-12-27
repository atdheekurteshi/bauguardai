/**
 * Brings a new answer or error into view. On a phone it often lands below the visible part of the page.
 * Elements opt in with the data-outcome attribute; an error wins over an older result.
 */
export function revealOutcome(root: HTMLElement | null) {
  if (!root) return;
  const outcomes = [...root.querySelectorAll<HTMLElement>('[data-outcome]')];
  (outcomes.find(item => item.getAttribute('role') === 'alert') ?? outcomes.at(-1))?.scrollIntoView({block: 'nearest'});
}
