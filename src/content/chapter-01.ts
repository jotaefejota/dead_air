import chapterDefinition from './chapter-01.json'
import type { Chapter_Definition } from '../engine/types'

/**
 * Presentation content for Station Nine. The graph keeps stable transmission
 * IDs so audio can be added later without changing the narrative engine.
 */
export const stationNineChapter = chapterDefinition as Chapter_Definition

export const stationNineTransmissions: Readonly<Record<string, string>> = {
  'tx-01-static-clears-a-lonely-voice-says-this-is-station-nine':
    'Static clears. A lonely voice says, “This is Station Nine.”',
  'tx-02-the-voice-asks-if-anyone-is-listening-from-the-old-road':
    '“Is anyone listening from the old road?”',
  'tx-03-a-wind-chime-sounds-the-voice-asks-will-you-answer':
    'A wind chime sounds. “Will you answer?”',
  'tx-04-the-radio-clicks-on-and-the-voice-thanks-you':
    'The radio clicks on. “Thank you. I thought I was alone.”',
  'tx-05-you-keep-silent-and-hear-a-second-breath-on-the-line':
    'You keep silent. Beneath the static, a second breath catches on the line.',
  'tx-06-the-voice-says-ill-take-that-as-listening':
    '“I’ll take that as listening,” the voice says.',
  'tx-07-the-voice-says-the-road-is-gone-but-the-lights-still-wait':
    '“The road is gone, but the lights still wait.”',
  'tx-08-in-the-static-you-hear-footsteps-stopping-outside-an-empty-booth':
    'In the static, you hear footsteps stop outside an empty booth.',
  'tx-09-the-signal-strengthens-and-a-distant-weather-bell-rings-once':
    'The signal strengthens. Far away, a weather bell rings once.',
  'tx-10-the-voice-asks-should-i-tell-them-you-are-here':
    '“Should I tell them you are here?”',
  'tx-11-a-red-light-wakes-on-the-far-hill':
    'A red light wakes on the far hill.',
  'tx-12-the-voice-lowers-to-a-whisper-and-keeps-your-name':
    'The voice lowers to a whisper and keeps your name.',
  'tx-13-the-voice-says-i-will-keep-the-channel-small':
    '“I will keep the channel small,” the voice says.',
  'tx-14-someone-answers-with-three-soft-clicks-from-beyond-the-rain':
    'Someone answers with three soft clicks from beyond the rain.',
  'tx-15-the-radio-hums-as-if-it-is-trying-to-remember-a-song':
    'The radio hums as if it is trying to remember a song.',
  'tx-16-the-voice-says-dawn-is-near-will-you-keep-the-radio-on':
    '“Dawn is near. Will you keep the radio on?”',
  'tx-17-the-dial-warms-under-your-hand':
    'The dial warms beneath your hand.',
  'tx-18-the-voice-says-goodnight-like-it-knows-you':
    'The voice says, “Goodnight,” like it knows you.',
  'tx-19-the-voice-says-then-we-will-listen-together':
    '“Then we will listen together,” the voice says.',
  'tx-20-at-sunrise-the-static-fades-but-one-small-light-stays-on':
    'At sunrise, the static fades, but one small light stays on at Station Nine.',
  'tx-21-you-switch-off-the-radio-and-hear-one-last-click-from-the-road':
    'You switch off the radio and hear one last click from the old road.',
}
