// Writes the comment that closes a Claude review, from the action's log.
// Run by .github/workflows/claude-review.yml. Fails when there was no review.
const fs = require('fs');

function getSummary(messages) {
  const result = messages.filter((message) => message.type === 'result').pop();
  if (!result || result.is_error || !(result.result || '').trim()) return null;

  const models = Object.keys(result.modelUsage || {}).join(', ');
  const minutes = Math.max(1, Math.round((result.duration_ms || 0) / 60000));
  return `## Claude review\n\n${result.result.trim()}\n\n---\n_${models} · ${minutes} min_\n`;
}

module.exports = { getSummary };

if (require.main === module) {
  const file = process.argv[2];
  const summary = file && getSummary(JSON.parse(fs.readFileSync(file, 'utf8')));
  if (!summary) {
    console.error('::error title=Not reviewed::Claude ended without a review. See the log of the step before.');
    process.exit(1);
  }
  process.stdout.write(summary);
}
