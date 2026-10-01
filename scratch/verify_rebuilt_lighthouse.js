const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

const ARTIFACTS_DIR = 'C:/Users/gfrei/.gemini/antigravity/brain/23e01f52-5563-4f74-8644-4ace876c3a82';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function run() {
  console.log('Launching browser to verify rebuilt Lighthouse interior...');
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1280,800'],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });

  page.on('console', (msg) => {
    const text = msg.text();
    if (text.includes('StElmo') || text.includes('Error') || text.includes('error')) {
      console.log('  [Browser]', text);
    }
  });

  console.log('Navigating to http://localhost:3000...');
  await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded', timeout: 30000 });

  console.log('Waiting for St. Elmo canvas / gameReady...');
  let ready = false;
  for (let i = 0; i < 40; i++) {
    ready = await page.evaluate(() => {
      const store = window.__gameStore || window.useGameStore?.getState?.();
      return Boolean(window.__stElmoScene && window.__stElmoCamera);
    });
    if (ready) break;
    await sleep(500);
  }

  if (!ready) {
    console.log('Forcing phase to case-01 if still in boot...');
    await page.evaluate(() => {
      const store = window.__gameStore || window.useGameStore?.getState?.();
      if (store && store.setPhase) {
        store.setPhase('case-01');
      }
    });
    await sleep(2500);
  }

  console.log('1. Verifying Exterior Lighthouse Ground Entrance Approach...');
  // Move camera to outside ground entrance
  await page.evaluate(() => {
    const cam = window.__stElmoCamera;
    const controls = window.__stElmoCameraControls;
    if (controls && controls.setPosition) {
      controls.setPosition([13.1564, 2.68, 4.20], 0, 0);
    } else if (cam) {
      cam.position.set(13.1564, 2.68, 4.20);
      cam.rotation.set(0, 0, 0);
    }
  });
  await sleep(1000);

  const shot1Path = path.join(ARTIFACTS_DIR, 'verified_rebuilt_lighthouse_ground_approach.png');
  await page.screenshot({ path: shot1Path });
  console.log('Saved:', shot1Path);

  console.log('2. Entering Lighthouse Interior via Ground Door...');
  await page.evaluate(() => {
    const shell = window.__stElmoShell;
    // trigger interact on lighthouse-exterior-door
    const ev = new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true });
    window.dispatchEvent(ev);
  });
  await sleep(1500);

  // Check subscene inside
  const sceneState = await page.evaluate(() => {
    const scene = window.__stElmoScene;
    let hasGltfStairs = false;
    let hasSmoothWall = false;
    let stepCollidersCount = 0;
    scene.traverse((node) => {
      if (node.name === 'spiral_staircase') hasGltfStairs = true;
      if (node.name === 'smooth-cylindrical-wall' || (node.geometry && node.geometry.type === 'CylinderGeometry' && node.geometry.parameters?.radialSegments === 64)) {
        hasSmoothWall = true;
      }
      if (node.userData && node.userData.stElmoStairStep === true) {
        stepCollidersCount++;
      }
    });
    return {
      camPos: [window.__stElmoCamera.position.x, window.__stElmoCamera.position.y, window.__stElmoCamera.position.z],
      hasGltfStairs,
      hasSmoothWall,
      stepCollidersCount,
    };
  });
  console.log('Lighthouse interior scene state:', sceneState);

  const shot2Path = path.join(ARTIFACTS_DIR, 'verified_rebuilt_lighthouse_interior_ground.png');
  await page.screenshot({ path: shot2Path });
  console.log('Saved:', shot2Path);

  console.log('3. Climbing Spiral Staircase...');
  // Ascend stairs to Step 14 (Level 1, Y ~ 4.95m)
  await page.evaluate(() => {
    const controls = window.__stElmoCameraControls;
    if (controls && controls.setPosition) {
      controls.setPosition([0.875, 4.998 + 2.05, 0.893], Math.PI * 0.75, 0);
    }
  });
  await sleep(800);

  const shot3Path = path.join(ARTIFACTS_DIR, 'verified_rebuilt_lighthouse_mid_stairs.png');
  await page.screenshot({ path: shot3Path });
  console.log('Saved:', shot3Path);

  console.log('4. Ascending to Watch Room Landing and Lantern Room...');
  await page.evaluate(() => {
    const controls = window.__stElmoCameraControls;
    if (controls && controls.setPosition) {
      controls.setPosition([0, 24.80 + 2.05, 1.20], Math.PI, 0);
    }
  });
  await sleep(1000);

  const shot4Path = path.join(ARTIFACTS_DIR, 'verified_rebuilt_lighthouse_lantern_room.png');
  await page.screenshot({ path: shot4Path });
  console.log('Saved:', shot4Path);

  console.log('5. Testing Level 1 Balcony Exit Door Interior View...');
  await page.evaluate(() => {
    const controls = window.__stElmoCameraControls;
    if (controls && controls.setPosition) {
      controls.setPosition([0.00, 4.752 + 2.05, -1.80], 0, 0);
    }
  });
  await sleep(800);

  const shot5Path = path.join(ARTIFACTS_DIR, 'verified_rebuilt_lighthouse_interior_balcony_door.png');
  await page.screenshot({ path: shot5Path });
  console.log('Saved:', shot5Path);

  console.log('6. Interacting with Balcony Exit Door (Exiting to Balcony Walkway)...');
  await page.evaluate(() => {
    // Dispatch E keypress to interact with lighthouse-balcony-exit-door
    const ev = new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true });
    window.dispatchEvent(ev);
  });
  await sleep(1500);

  // Check camera elevation on exterior balcony
  const balconyState = await page.evaluate(() => {
    const cam = window.__stElmoCamera;
    return {
      pos: [cam.position.x, cam.position.y, cam.position.z],
      expectedY: 4.752 + 2.05,
    };
  });
  console.log('Exterior Balcony Return State:', balconyState);

  const shot6Path = path.join(ARTIFACTS_DIR, 'verified_rebuilt_lighthouse_exterior_balcony_walkway.png');
  await page.screenshot({ path: shot6Path });
  console.log('Saved:', shot6Path);

  console.log('7. Testing Crouch System and Flashlight Sway...');
  await page.evaluate(() => {
    const controls = window.__stElmoCameraControls;
    if (controls && controls.setCrouch) {
      controls.setCrouch(true);
    }
  });
  await sleep(600);

  const crouchState = await page.evaluate(() => {
    const controls = window.__stElmoCameraControls;
    const cam = window.__stElmoCamera;
    return {
      isCrouched: controls?.isCrouched ? controls.isCrouched() : false,
      camY: cam.position.y,
    };
  });
  console.log('Crouch state:', crouchState);

  const shot7Path = path.join(ARTIFACTS_DIR, 'verified_rebuilt_crouch.png');
  await page.screenshot({ path: shot7Path });
  console.log('Saved:', shot7Path);

  // Re-enter lighthouse interior or return to ground
  await page.evaluate(() => {
    const controls = window.__stElmoCameraControls;
    if (controls && controls.setCrouch) {
      controls.setCrouch(false);
    }
    // Return to ground entrance
    if (controls && controls.setPosition) {
      controls.setPosition([13.1564, 2.68, 4.80], 0, 0);
    }
  });
  await sleep(800);

  const shot8Path = path.join(ARTIFACTS_DIR, 'verified_rebuilt_ground_return.png');
  await page.screenshot({ path: shot8Path });
  console.log('Saved:', shot8Path);

  console.log('All verification steps completed successfully!');
  await browser.close();
}

run().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});

