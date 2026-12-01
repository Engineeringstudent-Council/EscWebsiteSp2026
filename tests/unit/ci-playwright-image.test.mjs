// The browser jobs in CI run inside Microsoft's Playwright container, whose
// browsers only match one exact @playwright/test version. When Dependabot
// bumps the package but not the image, every browser test fails at once
// with "Executable doesn't exist". This catches it with a clear message.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const lock = JSON.parse(readFileSync(new URL('package-lock.json', root), 'utf8'));
const installed = lock.packages['node_modules/@playwright/test'].version;
const ci = readFileSync(new URL('.github/workflows/ci.yml', root), 'utf8');

test('CI Playwright containers match the installed @playwright/test', () => {
  const images = [...ci.matchAll(/mcr\.microsoft\.com\/playwright:v([\d.]+)-/g)].map((m) => m[1]);
  assert.ok(images.length > 0, 'expected at least one Playwright container in ci.yml');
  for (const version of images) {
    assert.equal(
      version,
      installed,
      `ci.yml uses mcr.microsoft.com/playwright:v${version} but package-lock.json installs @playwright/test ${installed}. Change the image tag to v${installed}.`,
    );
  }
});
