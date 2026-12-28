// Fails a pull request whose description doesn't say what it is for.
// Run by .github/workflows/pr-aim.yml, which passes the description in PR_BODY.

// Returns the text under the "Aim" heading, without the template's comments.
function getAim(body) {
  const lines = (body || '')
    // GitHub hides everything after a comment that is never closed.
    .replace(/<!--[\s\S]*?(-->|$)/g, '')
    .split(/\r?\n/);
  const start = lines.findIndex((line) => /^#{1,6}\s+aim\s*:?\s*#*\s*$/i.test(line));
  if (start === -1) return '';

  // The section ends at the next heading, or at the line above a signature.
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^(#{1,6}\s|-{3,}\s*$)/.test(line));
  return (end === -1 ? rest : rest.slice(0, end)).join('\n').trim();
}

const hasAim = (body) => /\p{L}/u.test(getAim(body));

module.exports = { getAim, hasAim };

if (require.main === module) {
  if (hasAim(process.env.PR_BODY)) {
    console.log('The aim is filled in.');
  } else {
    console.log(
      '::error title=This PR has no aim::Add an "## Aim" section to the description, saying what this PR achieves and why. The template is in .github/pull_request_template.md.'
    );
    process.exit(1);
  }
}
