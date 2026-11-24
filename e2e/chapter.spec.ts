import { expect, test, type Page } from '@playwright/test'

async function startInTextMode(page: Page) {
  await page.goto('/?e2e=1')
  await page.getByRole('button', { name: 'Begin' }).click()
  await page.getByRole('button', { name: 'Continue in text mode' }).click()
  await expect(page.getByRole('main')).toHaveAttribute('data-current-node', 'choice-answer-the-call')
}

async function submit(page: Page, response: string) {
  await page.getByLabel('Your response').fill(response)
  await page.getByRole('button', { name: 'Transmit' }).click()
}

test.describe('chapter in deterministic audio-free mode', () => {
  test('reaches the three-choice open-channel ending', async ({ page, context }) => {
    await context.grantPermissions(['microphone'])
    await startInTextMode(page)

    await submit(page, 'answer')
    await submit(page, 'send')
    await submit(page, 'keep the radio on')

    await expect(page.getByRole('heading', { name: 'Transmission ended' })).toBeVisible({ timeout: 5_000 })
    await expect(page.getByText('At sunrise, the static fades, but one small light stays on at Station Nine.')).toBeVisible()
  })

  test('reaches the alternate ending and starts a fresh replay', async ({ page }) => {
    await startInTextMode(page)

    await submit(page, 'listen')
    await submit(page, 'no')
    await submit(page, 'goodbye')

    await expect(page.getByText('You switch off the radio and hear one last click from the old road.')).toBeVisible({ timeout: 5_000 })
    await page.getByRole('button', { name: 'Play again' }).click()
    await page.getByRole('button', { name: 'Continue in text mode' }).click()
    await expect(page.getByRole('main')).toHaveAttribute('data-current-node', 'choice-answer-the-call')
    await expect(page.getByRole('heading', { name: 'Incoming transmission' })).toBeVisible()
  })
})
