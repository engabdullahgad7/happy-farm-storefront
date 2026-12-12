/**
 * Verifies the escalating lockout policy against the spec the owner asked for:
 *   5 failures -> 30s lock, then 3 failures -> 15min lock, then reset to stage 1.
 */
import {
  checkThrottle,
  registerFailure,
  clearThrottle,
  isTerminalLock,
} from "../src/server/loginThrottle";

const IP = "203.0.113.9";
let failed = false;

function assert(label: string, condition: boolean, extra = "") {
  console.log(`${condition ? "PASS" : "FAIL"} - ${label}${extra ? " :: " + extra : ""}`);
  if (!condition) failed = true;
}

// --- Stage 1: five free attempts, the fifth triggers a 30s lock ---
for (let i = 1; i <= 4; i += 1) {
  const v = registerFailure(IP);
  assert(`attempt ${i} not locked`, v.allowed === false && (v as any).retryAfterSeconds === 0,
    JSON.stringify(v));
}
const fifth = registerFailure(IP);
assert("5th failure locks for 30s", !fifth.allowed && (fifth as any).retryAfterSeconds === 30,
  JSON.stringify(fifth));

const duringLock = checkThrottle(IP);
assert("blocked while locked", !duringLock.allowed && (duringLock as any).retryAfterSeconds > 0);

// --- After the 30s lock expires, stage 2 allows only 3 attempts ---
const realNow = Date.now;
Date.now = () => realNow() + 31_000;
const afterLock = checkThrottle(IP);
assert("lock expired -> allowed again", afterLock.allowed === true, JSON.stringify(afterLock));

for (let i = 1; i <= 2; i += 1) {
  const v = registerFailure(IP);
  assert(`stage2 attempt ${i} not locked`, (v as any).retryAfterSeconds === 0, JSON.stringify(v));
}
const thirdStage2 = registerFailure(IP);
assert("3rd failure in stage 2 locks for 15min", !thirdStage2.allowed && (thirdStage2 as any).retryAfterSeconds === 900,
  JSON.stringify(thirdStage2));
assert("during the 15min lock the page is closed (terminal)", isTerminalLock(IP) === true);

// --- After the 15min lock, the policy resets to stage 1 (5 attempts) ---
Date.now = () => realNow() + 16 * 60_000;
const afterLongLock = checkThrottle(IP);
assert("after 15min lock -> allowed again", afterLongLock.allowed === true);
assert("no longer terminal after the lock expires", isTerminalLock(IP) === false);

let stage1Again = true;
for (let i = 1; i <= 4; i += 1) {
  const v = registerFailure(IP);
  if ((v as any).retryAfterSeconds !== 0) stage1Again = false;
}
assert("counter restarted at stage 1 (4 attempts free)", stage1Again);

// --- A good password wipes everything ---
clearThrottle(IP);
assert("clear resets", checkThrottle(IP).allowed === true);

Date.now = realNow;
console.log(failed ? "\nRESULT: FAILED" : "\nRESULT: ALL PASS");
process.exit(failed ? 1 : 0);
