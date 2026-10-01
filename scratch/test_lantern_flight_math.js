// Test mathematical geometry for Lantern Room Flight and Enclosure
const Y_LVL3 = 17.868;
const Y_LANTERN = 24.60;
const STEP_COUNT = 32;
const RISE = (Y_LANTERN - Y_LVL3) / STEP_COUNT;

const START_DEG = 60.0;
const SWEEP_DEG = 270.0;
const DEG_PER_STEP = SWEEP_DEG / STEP_COUNT;

console.log('Lantern Flight Specs:');
console.log('Rise per step:', RISE.toFixed(4), 'm (', (RISE * 100).toFixed(1), 'cm )');
console.log('Degrees per step:', DEG_PER_STEP.toFixed(2), 'deg');

const R_IN = 0.70;
const R_OUT = 1.70;
const R_WALK = 1.20;

const stepDetails = [];
for (let i = 0; i < STEP_COUNT; i++) {
  const deg = START_DEG + i * DEG_PER_STEP;
  const rad = deg * Math.PI / 180;
  const y = Y_LVL3 + (i + 1) * RISE;
  const x = Math.sin(rad) * R_WALK;
  const z = -Math.cos(rad) * R_WALK;
  const treadRun = R_WALK * (DEG_PER_STEP * Math.PI / 180);
  stepDetails.push({ i, deg: (deg % 360).toFixed(1), x: x.toFixed(2), z: z.toFixed(2), y: y.toFixed(2), treadRun: treadRun.toFixed(3) });
}

console.log('First 3 steps:', stepDetails.slice(0, 3));
console.log('Last 3 steps:', stepDetails.slice(-3));
console.log('Tread run at walking radius R =', R_WALK, 'is', stepDetails[0].treadRun, 'm');

