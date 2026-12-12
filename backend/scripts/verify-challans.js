/* Runs the 22 organizer challan verification cases against the API. */
const fs = require('fs');
const path = require('path');

const API = (process.env.API_URL || 'http://localhost:5000').replace(/\/$/, '');
const cases = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'challan_verification_tests.json'), 'utf8'));

(async () => {
  let pass = 0;
  for (const c of cases) {
    const url = `${API}/api/fees/verify/${encodeURIComponent(c.challanNumber)}?code=${encodeURIComponent(c.verificationCode || '')}`;
    let got;
    try { got = (await (await fetch(url)).json()).result; } catch (e) { got = `ERROR ${e.message}`; }
    const ok = got === c.expectedResult;
    if (ok) pass++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${c.challanNumber.padEnd(16)} ${String(c.verificationCode || '').padEnd(10)} expected=${c.expectedResult.padEnd(13)} got=${got}  (${c.note || ''})`);
  }
  console.log(`\n${pass}/${cases.length} challan verification cases passed`);
  process.exitCode = pass === cases.length ? 0 : 1;
})();
