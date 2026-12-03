import { expect, test, type Page } from '@playwright/test'

async function powerOn(page: Page) {
  await page.goto('/?e2e=1&locale=es-ES')
  await expect(page.getByRole('button', { name: 'Transmitir' })).toBeDisabled()
  await page.getByRole('button', { name: 'Encender radio' }).click()
  await expect(page.getByRole('main')).toHaveAttribute('data-device-state', 'playing')
  await expect(page.getByRole('main')).toHaveAttribute('data-current-node', 'choice-route')
}
async function submit(page: Page, response: string) {
  await page.getByLabel('Tu respuesta').fill(response)
  await page.getByRole('button', { name: 'Transmitir' }).click()
}

test.describe('Frecuencia 92 physical radio lifecycle', () => {
  test('powers on, reaches the inside ending, then auto-powers off', async ({ page }) => {
    await powerOn(page)
    await submit(page, 'escalera'); await submit(page, 'futuro'); await submit(page, 'escritorio'); await submit(page, 'dentro')
    await expect(page.getByText('Nos vamos. Mañana volveremos con ayuda. ¡Gracias, cambio y corto!')).toBeVisible()
    await expect(page.getByRole('main')).toHaveAttribute('data-device-state', 'off')
    await expect(page.getByRole('button', { name: 'Transmitir' })).toBeDisabled()
  })
  test('manual POWER off cancels the session and a new power-on starts fresh', async ({ page }) => {
    await powerOn(page)
    await page.getByRole('button', { name: 'Apagar radio' }).click()
    await expect(page.getByRole('main')).toHaveAttribute('data-device-state', 'off')
    await page.getByRole('button', { name: 'Encender radio' }).click()
    await expect(page.getByRole('main')).toHaveAttribute('data-current-node', 'choice-route')
  })
})
