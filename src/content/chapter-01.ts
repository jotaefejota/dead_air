import chapterDefinition from './chapter-01.json'
import transmissionText from './transmissions.json'
import type { Chapter_Definition } from '../engine/types'

/**
 * Presentation content for Station Nine. The graph keeps stable transmission
 * IDs so audio can be added later without changing the narrative engine.
 */
export const stationNineChapter = chapterDefinition as Chapter_Definition

export const stationNineTransmissions: Readonly<Record<string, string>> = transmissionText
