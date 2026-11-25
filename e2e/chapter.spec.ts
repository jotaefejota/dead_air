import { expect, test, type Page } from '@playwright/test'

async function startInTextMode(page: Page) {
  await page.goto('/?e2e=1')
  await page.getByRole('button', { name: 'Empezar' }).click()
  await page.getByRole('button', { name: 'Continuar en modo texto' }).click()
  await expect(page.getByRole('main')).toHaveAttribute('data-current-node', 'choice-route')
}

async function submit(page: Page, response: string) {
  await page.getByLabel('Tu respuesta').fill(response)
  await page.getByRole('button', { name: 'Transmitir' }).click()
}

test.describe('Frecuencia 92 in deterministic audio-free mode', () => {
  test('reaches the inside ending through Spanish text choices', async ({ page, context }) => {
    await context.grantPermissions(['microphone'])
    await startInTextMode(page)

    await submit(page, 'escalera')
    await submit(page, 'futuro')
    await submit(page, 'escritorio')
    await submit(page, 'dentro')

    await expect(page.getByRole('heading', { name: 'Transmisión terminada' })).toBeVisible({ timeout: 5_000 })
    await expect(page.getByText('Nos vamos. Mañana volveremos con ayuda. ¡Gracias, cambio y corto!')).toBeVisible()
  })

  test('reaches the garden ending and starts a fresh Spanish replay', async ({ page }) => {
    await startInTextMode(page)

    await submit(page, 'pasillo')
    await submit(page, 'no soy Hugo')
    await submit(page, 'libros')
    await submit(page, 'jardín')

    await expect(page.getByText('Qué raro. Bueno, mañana enseñamos esto a los vecinos. ¡Gracias, cambio y corto!')).toBeVisible({ timeout: 5_000 })
    await page.getByRole('button', { name: 'Jugar de nuevo' }).click()
    await page.getByRole('button', { name: 'Continuar en modo texto' }).click()
    await expect(page.getByRole('main')).toHaveAttribute('data-current-node', 'choice-route')
    await expect(page.getByRole('heading', { name: 'Transmisión entrante' })).toBeVisible()
  })
})
