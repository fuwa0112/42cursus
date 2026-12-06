import {readFileSync} from 'node:fs';
import {get} from 'node:https';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const ca = readFileSync(join(process.env.DATA_DIR || 'data','tls','ca.crt'));
const port = Number(process.env.PORT || 8443);
function read(path) {
  return new Promise((resolve,reject) => {
    const req = get({hostname:'127.0.0.1',port,path,ca}, res => {
      let body = ''; res.setEncoding('utf8');
      res.on('data', chunk => {body += chunk});
      res.on('error', reject);
      res.on('end', () => res.statusCode === 200 ? resolve(body) : reject(Error(path+' HTTP '+res.statusCode)));
    });
    req.setTimeout(5000, () => req.destroy(Error('HTTPS timeout')));
    req.on('error',reject);
  });
}
assert.equal(JSON.parse(await read('/healthz')).ok,true);
if(process.argv.includes('--review')){
  assert.match(await read('/'), /assets\/local-session\.js/);
  assert.match(await read('/assets/local-session.js'), /function replyCounts/);
  assert.match(await read('/online'), /assets\/online\.js/);
  assert.equal(JSON.parse(await read('/api/me')).user,null);
  console.log('HTTPS, local game, online lobby, guest API: OK');
}
