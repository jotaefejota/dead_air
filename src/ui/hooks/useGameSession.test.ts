import { describe, expect, it } from 'vitest'
import { frecuencia92Effects, frecuencia92Transmissions } from '../../content/chapter-01'
import { resolveTransmissionText } from './useGameSession'

describe('transmission presentation', () => {
  it('resolves authored dialogue only, never delivery or cue descriptions', () => {
    const text = resolveTransmissionText('f92-01', frecuencia92Transmissions)
    expect(text).toBe('¿Hugo? ¿Me recibes? Estoy dentro de la casa. Tengo una escalera y un pasillo oscuro. Tú viste el plano. ¿Por dónde era la biblioteca? ¿Escalera o pasillo? Cambio.')
    expect(text).not.toContain('bajito, urgente')
    expect(text).not.toContain(frecuencia92Effects.power_click.description)
  })

  it('rejects missing dialogue IDs rather than inventing transcript text', () => {
    expect(() => resolveTransmissionText('f92-missing', frecuencia92Transmissions)).toThrow('Missing dialogue for transmission "f92-missing".')
  })
})
