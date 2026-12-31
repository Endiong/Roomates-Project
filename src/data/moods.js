export const EMOJI_OPTIONS = ['✨', '🍕', '😴', '💀', '🎉', '😭', '🧼', '💃', '📚', '🍞', '🤩', '😤'];
export const MOOD_MIN = 6;
export const MOOD_MAX = 72;

export function formatRelativeTime(timestamp) {
  const date = timestamp?.toDate ? timestamp.toDate() : null;
  if (!date) return '';
  const diff = Date.now() - date.getTime();
  if (diff < 60000) return 'just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
