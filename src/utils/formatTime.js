/**
 * Formata segundos como `MM:SS` (mantém o display do timer dos minigames).
 * @param {number} totalSeconds
 * @returns {string}
 */
export default function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
