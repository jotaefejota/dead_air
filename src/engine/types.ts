/** Stable identifier for a node in a chapter's narrative graph. */
export type NodeId = string

/** A named label representing the narrative meaning of a player response. */
export type Intent = string

/**
 * An intent label paired with the authored keywords used by keyword classifiers.
 */
export interface IntentDefinition {
  label: Intent
  keywords: string[]
}

/** An outgoing edge from a choice node. */
export interface Branch {
  intents: IntentDefinition[]
  targetNodeId: NodeId
  confirmationTransmissionId?: string
}

/**
 * The branch taken when no other branch matches a player response.
 * Its target must differ from the owning ChoiceNode's id.
 */
export interface DefaultBranch {
  targetNodeId: NodeId
  clarificationTransmissionId?: string
}

/** A node that plays transmissions and then advances without player input. */
export interface DialogueNode {
  id: NodeId
  kind: 'dialogue'
  transmissions: string[]
  variations?: string[][]
  nextNodeId: NodeId
}

/** A node that prompts the player and waits for a response. */
export interface ChoiceNode {
  id: NodeId
  kind: 'choice'
  promptTransmissionId: string
  branches: Branch[]
  defaultBranch: DefaultBranch
}

/** A shared branch destination that advances automatically. */
export interface ConvergenceNode {
  id: NodeId
  kind: 'convergence'
  transmissions: string[]
  nextNodeId: NodeId
}

/** A terminal node in a chapter. */
export interface EndingNode {
  id: NodeId
  kind: 'ending'
  transmissionId: string
}

/** Any node that can occur in a narrative graph. */
export type NarrativeNode = DialogueNode | ChoiceNode | ConvergenceNode | EndingNode

/**
 * Maps a player response to zero or one candidate intent.
 * Implementations are injected into the engine and must not create new intents.
 */
export type IntentClassifier = (
  response: string,
  candidateIntents: IntentDefinition[],
) => Intent | null

/** External static data describing a complete narrative graph. */
export interface Chapter_Definition {
  id: string
  startNodeId: NodeId
  nodes: Record<NodeId, NarrativeNode>
}

/** Convenience alias for a chapter definition. */
export type Chapter = Chapter_Definition

/** Mutable runtime snapshot for one uninterrupted chapter playthrough. */
export interface SessionState {
  currentNodeId: NodeId
  branchHistory: NodeId[]
  seed: number
  complete: boolean
}

/** The pure engine's state transition result. */
export interface AdvanceResult {
  nextNode: NarrativeNode
  transmissionsToPlay: string[]
  sessionState: SessionState
  /** Decision details from the exact classifier invocation that advanced a choice. */
  classifierResult?: Intent | null
  selectedBranch?: Intent | 'DefaultBranch'
  destinationNodeId?: NodeId
}
