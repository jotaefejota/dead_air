import type { Chapter_Definition, IntentDefinition } from '../engine/types'
import type { TransmissionManifest } from '../audio/AudioSystem'
import manifests from '../audio/f92-locales.json'
import { frecuencia92Chapter, frecuencia92Transmissions } from './chapter-01'

export const SUPPORTED_LOCALES = ['en-US', 'es-ES'] as const
export type Locale = typeof SUPPORTED_LOCALES[number]
export interface LocalePack {
  locale: Locale
  title: string
  dialogueById: Readonly<Record<string, string>>
  intentsByNode: Readonly<Record<string, readonly IntentDefinition[]>>
  ui: Readonly<Record<string, string>>
  manifest: TransmissionManifest
}
const englishDialogue: Readonly<Record<string, string>> = {
  "f92-01": "Hugo? Can you hear me? I'm inside the house. There's a staircase and a dark hallway. You saw the plan. Which way was the library? Stairs or hallway? Over.",
  "f92-02": "I didn't catch that clearly. I'll try the hallway.",
  "f92-03": "I'm going up... Wait. I can see the library door from here, down below! Good call, Hugo.",
  "f92-04": "I'm taking the hallway... Here it is! The door to the books. Thanks, Hugo. I was completely turned around.",
  "f92-05": "I'm in. So many books! Hey... wait. You're not Hugo. Who are you?",
  "f92-06": "From 2026? Oh, come on. It's 1992. My dad can't stop talking about the Barcelona Olympics... Are you serious?",
  "f92-07": "Okay... I don't know who you are, but you were right. And I need a guide.",
  "f92-08": "This is strange. I don't know how you got onto our channel. But you helped me, and I trust you.",
  "f92-09": "Hugo and I are looking for papers to save the garden. They're going to cut it down to build a supermarket. Even hedgehogs live here. There are books everywhere, and a desk. Where should I look first?",
  "f92-10": "I'll look through the books... A diary! It says they left some photos and a letter in the desk.",
  "f92-11": "I'm opening the drawer... Photos and a letter! It says the diary is among the gardening books.",
  "f92-12": "I didn't hear you clearly. I'll start with the books.",
  "f92-13": "We've got everything! The diary, the photos, and the letter. The owner wanted this garden to remain for children and animals. We can show it to the neighbors!",
  "f92-14": "Wait... There's a very long case behind the desk. Empty. Like a guitar case.",
  "f92-15": "Shh! A car's pulled up. There's a man I don't know... and he's carrying another case just like it. He's coming in. Do I hide the papers here, or take them to the garden?",
  "f92-16": "Okay. I'll hide them behind the books and go out the back door.",
  "f92-17": "I'm outside! Hugo is with me. The man's gone into the library... I can hear him opening the case. What could it be?",
  "f92-18": "We're leaving. We'll come back tomorrow with help. Thank you, over and out!",
  "f92-19": "Yes! I'll take them to the hiding place in the garden. Hugo is waiting for me by the lemon tree.",
  "f92-20": "We hid them! The man's at the window... He saw us. Wait... He's waving at us!",
  "f92-21": "That's strange. Anyway, tomorrow we'll show this to the neighbors. Thank you, over and out!",
  "f92-22": "I don't know whether it's better to hide them inside or get out. I'm taking the papers to the garden. It's closer to Hugo."
}
const englishIntents: Readonly<Record<string, readonly IntentDefinition[]>> = {
  'choice-route': [{ label: 'stairs', keywords: ['stairs', 'staircase', 'go up', 'upstairs', 'take the stairs', 'not hallway', 'do not take the hallway'] }, { label: 'hallway', keywords: ['hallway', 'dark hallway', 'straight ahead', 'corridor', 'go down the hall', 'not stairs', 'do not take the stairs'] }],
  'choice-identity': [{ label: 'future', keywords: ['2026', 'twenty twenty-six', 'from the future', 'future', "i'm not hugo", 'i am not hugo', "i'm someone else", 'i am someone else'] }, { label: 'help', keywords: ['help', 'i can help you', "i'm here to help", 'i am here to help', 'let me help', 'want to help'] }],
  'choice-search': [{ label: 'books', keywords: ['books', 'book', 'look through the books', 'search the books', 'not desk', 'do not search the desk'] }, { label: 'desk', keywords: ['desk', 'drawer', 'search the desk', 'look in the desk', 'not books', 'do not search the books'] }],
  'choice-escape': [{ label: 'inside', keywords: ['inside', 'hide inside', 'hide the papers inside', 'stay inside', 'not garden', 'do not go to the garden'] }, { label: 'garden', keywords: ['garden', 'take them to the garden', 'go outside', 'go to the garden', 'not inside', 'do not hide inside'] }],
}
const englishUi = { powerOn: 'Turn radio on', powerOff: 'Turn radio off', off: 'Radio off.', booting: 'Tuning frequency…', disconnecting: 'Disconnecting channel…', receiving: 'Receiving transmission…', recording: 'Recording — hold the button.', processing: 'Processing response…', textReady: 'Text channel ready.', ready: 'Channel ready.', frequency: 'Frequency 92', speaker: 'Speaker grille', transmission: 'Current transmission', incoming: 'Incoming transmission', noPower: 'No power.', waiting: 'Waiting for a signal…', response: 'Your response', transmit: 'Transmit', holdToTalk: 'Hold to talk', pttGuidance: 'Hold to talk. Release to listen.', releaseToSend: 'Recording — release to send', language: 'Language', english: 'English', spanish: 'Español', noResponse: 'No response detected. Try again or switch to text mode.', turnOnHint: 'Push the power knob to tune in.', typeInstead: 'Type instead', captions: 'Captions', replay: 'Replay', credits: 'Next chapter coming soon…' } as const
const spanishUi = { powerOn: 'Encender radio', powerOff: 'Apagar radio', off: 'Radio apagada.', booting: 'Iniciando frecuencia…', disconnecting: 'Desconectando canal…', receiving: 'Recibiendo transmisión…', recording: 'Grabando — mantén el botón pulsado.', processing: 'Procesando respuesta…', textReady: 'Canal de texto preparado.', ready: 'Canal preparado.', frequency: 'Frecuencia 92', speaker: 'Rejilla del altavoz', transmission: 'Transmisión actual', incoming: 'Transmisión entrante', noPower: 'Sin alimentación.', waiting: 'Esperando una señal…', response: 'Tu respuesta', transmit: 'Transmitir', holdToTalk: 'Mantén pulsado para hablar', pttGuidance: 'Mantén pulsado para hablar. Suelta para escuchar.', releaseToSend: 'Grabando — suelta para enviar', language: 'Idioma', english: 'English', spanish: 'Español', noResponse: 'No se ha detectado respuesta. Inténtalo de nuevo o cambia al modo texto.', turnOnHint: 'Pulsa el mando de encendido para sintonizar.', typeInstead: 'Escribir en su lugar', captions: 'Subtítulos', replay: 'Repetir', credits: 'Próximo capítulo muy pronto…' } as const
function sourceIntents(): Record<string, readonly IntentDefinition[]> { return Object.fromEntries(Object.entries(frecuencia92Chapter.nodes).filter((entry): entry is [string, Extract<Chapter_Definition['nodes'][string], { kind: 'choice' }>] => entry[1].kind === 'choice').map(([id, node]) => [id, node.branches.flatMap(branch => branch.intents)])) }
export const localePacks: Readonly<Record<Locale, LocalePack>> = {
  'en-US': { locale: 'en-US', title: 'Frequency 92', dialogueById: englishDialogue, intentsByNode: englishIntents, ui: englishUi, manifest: manifests['en-US'] },
  'es-ES': { locale: 'es-ES', title: 'Frecuencia 92', dialogueById: frecuencia92Transmissions, intentsByNode: sourceIntents(), ui: spanishUi, manifest: manifests['es-ES'] },
}
/** Adapts only branch vocabulary. Node IDs, targets, defaults, and transmissions remain canonical. */
export function localizedChapter(locale: Locale): Chapter_Definition {
  const pack = localePacks[locale]
  return { ...frecuencia92Chapter, nodes: Object.fromEntries(Object.entries(frecuencia92Chapter.nodes).map(([id, node]) => node.kind !== 'choice' ? [id, node] : [id, { ...node, branches: node.branches.map((branch, index) => ({ ...branch, intents: [pack.intentsByNode[id][index]] })) }])) }
}
