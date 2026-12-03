import { expect, test, type Page } from '@playwright/test'

async function powerOn(page: Page) {
  await page.goto('/?e2e=1&locale=es-ES')
  await expect(page.getByRole('button', { name: 'Transmitir' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Encender radio' }).click()
  await expect(page.getByRole('main')).toHaveAttribute('data-device-state', 'playing')
  await expect(page.getByRole('main')).toHaveAttribute('data-current-node', 'choice-route')
  await expect(page.locator('.ptt-hotspot--guided')).toBeVisible(); await expect(page.locator('.ptt-guidance')).toBeVisible({ timeout: 8000 }) // hint follows the glow by 5 s
}
async function submit(page: Page, response: string) {
  if (!(await page.getByLabel('Tu respuesta').count())) await page.getByRole('button', { name: 'Escribir en su lugar' }).click({ timeout: 8000 }) // follows the Hold-to-talk hint by 5 s
  await page.getByLabel('Tu respuesta').fill(response)
  await page.getByRole('button', { name: 'Transmitir' }).click()
}

test.describe('Frecuencia 92 physical radio lifecycle', () => {
  test('reveals the cinematic ending after the inside route', async ({ page }) => {
    await powerOn(page)
    await submit(page, 'escalera'); await submit(page, 'futuro'); await submit(page, 'escritorio'); await submit(page, 'dentro')
    await expect(page.getByRole('heading', { name: 'Dead Air' })).toBeVisible()
    await expect(page.getByText('Próximo capítulo muy pronto…')).toBeVisible()
    await page.getByRole('button', { name: 'Repetir' }).click()
    await expect(page.getByRole('main')).toHaveAttribute('data-current-node', 'choice-route')
  })
  test('manual POWER off cancels the session and a new power-on starts fresh', async ({ page }) => {
    await powerOn(page)
    await page.getByRole('button', { name: 'Apagar radio' }).click()
    await expect(page.getByRole('main')).toHaveAttribute('data-device-state', 'off')
    await page.getByRole('button', { name: 'Encender radio' }).click()
    await expect(page.getByRole('main')).toHaveAttribute('data-current-node', 'choice-route')
  })
})
