import {
  MAGNITUDE_TEST_VECTORS,
  computeMagnitude,
  intensityFromMagnitude,
  shakeAmpFromMagnitude,
} from "./magnitude.js";

let failed = 0;
for (const v of MAGNITUDE_TEST_VECTORS) {
  const got = computeMagnitude(v.input);
  if (got !== v.expected) {
    console.error(`FAIL ${v.name}: expected ${v.expected}, got ${got}`);
    failed++;
  } else {
    console.log(`ok ${v.name} → ${got}`);
  }
}

if (intensityFromMagnitude(2.5) !== "tremor") {
  console.error("FAIL intensity tremor");
  failed++;
}
if (intensityFromMagnitude(8.2) !== "major") {
  console.error("FAIL intensity major");
  failed++;
}
if (!(shakeAmpFromMagnitude(9) > shakeAmpFromMagnitude(3))) {
  console.error("FAIL shakeAmp monotonic");
  failed++;
}

if (failed) {
  console.error(`${failed} failed`);
  process.exit(1);
}
console.log("all magnitude tests passed");
