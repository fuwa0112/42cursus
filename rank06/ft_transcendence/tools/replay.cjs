const fs = require('node:fs');
const game = require('../app/static/ace/flow');
const {seed,choices,campus,rules_version = 1} = JSON.parse(fs.readFileSync(0,'utf8'));
const run = game.create(seed,campus,rules_version);
for (const key of choices) {
  if (run.s.phase === 'end') throw Error('Run already finished');
  if (!game.decision(run) && key !== null) throw Error('Unexpected choice');
  game.press(run,key);
}
if (run.s.phase !== 'end') throw Error('Incomplete run');
console.log(JSON.stringify({ending:run.s.done.result,score:run.s.score,campus:run.s.campus}));
