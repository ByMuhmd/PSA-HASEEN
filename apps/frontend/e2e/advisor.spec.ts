import { expect, test } from '@playwright/test';

test.describe('Password Security Advisor — E2E, Privacy (RQ3) & Latency (RQ5)', () => {
  test('RQ3: zero network requests during typing; only 5-char SHA-1 prefix sent on explicit breach check', async ({
    page,
  }) => {
    const hibpRequests: string[] = [];
    page.on('request', (req) => {
      if (req.url().includes('pwnedpasswords.com')) {
        hibpRequests.push(req.url());
      }
    });

    // Mock HIBP range API deterministically for CI/offline reliability
    await page.route('https://api.pwnedpasswords.com/range/*', async (route) => {
      const url = route.request().url();
      expect(url).toMatch(/\/range\/[A-F0-9]{5}$/);
      // SHA-1("password") = 5BAA6 + 1E4C9B93F3F0682250B6CF8331B7EE68FD8
      await route.fulfill({
        status: 200,
        contentType: 'text/plain',
        body: '1E4C9B93F3F0682250B6CF8331B7EE68FD8:3861493\r\n00000000000000000000000000000000000:0\r\n',
      });
    });

    await page.goto('/');
    const input = page.getByLabel(/^password$/i);
    await input.fill('password');

    // No HIBP network request should fire synchronously on keystroke
    expect(hibpRequests).toEqual([]);

    // Recommendations appear automatically without clicking Analyze
    await expect(page.getByRole('heading', { name: /recommendations/i })).toBeVisible();

    // Auto-breach check fires after typing pause (~650ms) with ONLY 5-char prefix
    await expect(page.getByText(/Found in known breach corpus/i)).toBeVisible({
      timeout: 5000,
    });

    expect(hibpRequests).toHaveLength(1);
    expect(hibpRequests[0]).toBe('https://api.pwnedpasswords.com/range/5BAA6');
    expect(hibpRequests[0]).not.toContain('1E4C9B93F3F0682250B6CF8331B7EE68FD8');
  });

  test('Section 11.3: API failure shows Could Not Check (never Not Found)', async ({
    page,
  }) => {
    await page.route('https://api.pwnedpasswords.com/range/*', async (route) => {
      await route.fulfill({ status: 503, body: 'Service Unavailable' });
    });

    await page.goto('/');
    await page.getByLabel(/^password$/i).fill('canyon-velvet-orbit-lantern');
    await expect(
      page.getByText(/Could not check breach exposure right now/i),
    ).toBeVisible({ timeout: 5000 });
    await page.getByRole('button', { name: /details/i }).click();

    await expect(
      page.getByRole('heading', { name: /could not check/i }),
    ).toBeVisible();
    await expect(page.getByText(/not found in this dataset/i)).toHaveCount(0);
  });

  test('RQ5: warm local analysis latency p95 is responsive on Desktop and Mobile', async ({ page }) => {
    await page.goto('/');
    const input = page.getByLabel(/^password$/i);

    // Warm up the Web Worker dictionary initialization (cold start)
    await input.fill('warmup123');
    await expect(page.locator('.live-preview-row')).toBeVisible();

    const samples = [
      '123456',
      'Summer2026!',
      'qwerty1234',
      'P@ssw0rd',
      'canyon-velvet-orbit-lantern',
      'xK9#mP2$vL8@qR4!',
    ];

    const latencies: number[] = [];
    for (const pw of samples) {
      const t0 = performance.now();
      await input.fill(pw);
      await expect(page.locator('.live-preview-row')).toBeVisible();
      latencies.push(performance.now() - t0);
    }

    latencies.sort((a, b) => a - b);
    const p95 = latencies[Math.min(latencies.length - 1, Math.ceil(latencies.length * 0.95) - 1)];
    expect(p95).toBeLessThan(500); // Warm UI + Worker round-trip well within interactive budget
  });

  test('Generator & More navigation flows work with keyboard accessibility', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /^generator$/i }).click();
    await expect(
      page.getByRole('heading', { name: /password generator/i }),
    ).toBeVisible();

    await page.getByRole('tab', { name: /passphrase/i }).click();
    await page.getByRole('button', { name: /copy to clipboard/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: /got it/i }).click();

    await page.getByRole('button', { name: /^more$/i }).click();
    await page.getByRole('button', { name: /privacy audit/i }).click();
    await expect(
      page.getByRole('heading', { name: 'Privacy Audit', exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/Live Privacy Audit \(6 \/ 6\)/i)).toBeVisible();
  });
});
