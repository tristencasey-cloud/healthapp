// Runs before `npm run deploy`. Deploying only uploads the built app, so stop if
// the source it was built from isn't on GitHub yet.
import { execSync } from 'node:child_process';

const git = (args) => execSync(`git ${args}`, { encoding: 'utf8', stdio: 'pipe' }).trim();

function stop(message) {
  console.error(`\nDeploy stopped: ${message}\n`);
  process.exit(1);
}

if (git('status --porcelain')) stop('you have uncommitted changes. Commit and push them first.');

let unpushed;
try {
  unpushed = git('rev-list --count @{u}..HEAD');
} catch {
  stop('this branch has never been pushed. Run: git push -u origin HEAD');
}
if (unpushed !== '0') stop(`${unpushed} commit(s) not pushed. Run: git push`);
