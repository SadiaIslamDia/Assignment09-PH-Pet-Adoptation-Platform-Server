/**
 * Escapes special regular expression characters so user search input
 * is matched literally in MongoDB $regex queries.
 */
function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = escapeRegex;
