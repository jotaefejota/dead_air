import { keywordClassifier } from './classifiers'
import type {
  AdvanceResult,
  Chapter_Definition,
  IntentClassifier,
  NarrativeNode,
  SessionState,
} from './types'

/**
 * Creates the initial runtime state for a chapter playthrough.
 * This function is pure when a seed is supplied.
 */
export function createSession(
  chapter: Chapter_Definition,
  seed?: number,
): SessionState {
  return {
    currentNodeId: chapter.startNodeId,
    branchHistory: [],
    seed: seed ?? Date.now(),
    complete: false,
  }
}

/**
 * Validates the structural integrity and completion paths of a chapter graph.
 * Returns one descriptive error for every violation found.
 */
export function validateChapter(chapter: Chapter_Definition): string[] {
  const errors: string[] = []
  const nodeIds = new Set(Object.keys(chapter.nodes))
  const adjacency = new Map<string, string[]>()
  const reverseAdjacency = new Map<string, string[]>()

  for (const nodeId of nodeIds) {
    adjacency.set(nodeId, [])
    reverseAdjacency.set(nodeId, [])
  }

  if (!nodeIds.has(chapter.startNodeId)) {
    errors.push(`Start node "${chapter.startNodeId}" does not exist in the chapter.`)
  }

  for (const [nodeId, node] of Object.entries(chapter.nodes)) {
    const targets = getTargets(node)

    for (const { targetNodeId, description } of targets) {
      if (!nodeIds.has(targetNodeId)) {
        errors.push(
          `Node "${nodeId}" has an unresolved ${description} target "${targetNodeId}".`,
        )
        continue
      }

      adjacency.get(nodeId)?.push(targetNodeId)
      reverseAdjacency.get(targetNodeId)?.push(nodeId)
    }

    if (node.kind === 'choice' && node.defaultBranch.targetNodeId === node.id) {
      errors.push(`Choice node "${nodeId}" has a default branch that targets itself.`)
    }
  }

  const reachableNodeIds = traverse(chapter.startNodeId, adjacency, nodeIds)
  for (const nodeId of nodeIds) {
    if (!reachableNodeIds.has(nodeId)) {
      errors.push(`Node "${nodeId}" is unreachable from start node "${chapter.startNodeId}".`)
    }
  }

  const endingNodeIds = new Set(
    Object.entries(chapter.nodes)
      .filter(([, node]) => node.kind === 'ending')
      .map(([nodeId]) => nodeId),
  )
  const nodesReachingEnding = traverseFromMany(endingNodeIds, reverseAdjacency)

  for (const nodeId of nodeIds) {
    if (!nodesReachingEnding.has(nodeId)) {
      errors.push(`Node "${nodeId}" cannot reach an ending node.`)
    }
  }

  return errors
}

function getTargets(
  node: NarrativeNode,
): Array<{ targetNodeId: string; description: string }> {
  switch (node.kind) {
    case 'dialogue':
    case 'convergence':
      return [{ targetNodeId: node.nextNodeId, description: 'next-node' }]
    case 'choice':
      return [
        ...node.branches.map((branch) => ({
          targetNodeId: branch.targetNodeId,
          description: 'branch',
        })),
        {
          targetNodeId: node.defaultBranch.targetNodeId,
          description: 'default branch',
        },
      ]
    case 'ending':
      return []
  }
}

function traverse(
  startNodeId: string,
  adjacency: ReadonlyMap<string, readonly string[]>,
  nodeIds: ReadonlySet<string>,
): Set<string> {
  if (!nodeIds.has(startNodeId)) {
    return new Set()
  }

  return traverseFromMany(new Set([startNodeId]), adjacency)
}

function traverseFromMany(
  startingNodeIds: ReadonlySet<string>,
  adjacency: ReadonlyMap<string, readonly string[]>,
): Set<string> {
  const visited = new Set<string>()
  const pending = [...startingNodeIds]

  while (pending.length > 0) {
    const nodeId = pending.pop()
    if (nodeId === undefined || visited.has(nodeId)) {
      continue
    }

    visited.add(nodeId)
    for (const targetNodeId of adjacency.get(nodeId) ?? []) {
      if (!visited.has(targetNodeId)) {
        pending.push(targetNodeId)
      }
    }
  }

  return visited
}
/**
 * Classifies a response at the current choice node and returns an immutable
 * transition to the selected branch destination.
 */
export function classifyAndAdvance(
  response: string,
  session: SessionState,
  chapter: Chapter_Definition,
  classifier: IntentClassifier = keywordClassifier,
): AdvanceResult {
  const currentNode = chapter.nodes[session.currentNodeId]

  if (currentNode.kind === 'ending') {
    return {
      nextNode: currentNode,
      transmissionsToPlay: [],
      sessionState: {
        ...session,
        branchHistory: [...session.branchHistory],
        complete: true,
      },
    }
  }

  if (currentNode.kind !== 'choice') {
    return {
      nextNode: currentNode,
      transmissionsToPlay: [],
      sessionState: {
        ...session,
        branchHistory: [...session.branchHistory],
      },
    }
  }

  const candidateIntents = currentNode.branches.flatMap((branch) => branch.intents)
  const matchedIntent = classifier(response, candidateIntents)
  const matchedBranch = matchedIntent === null
    ? undefined
    : currentNode.branches.find((branch) =>
        branch.intents.some((intent) => intent.label === matchedIntent),
      )
  const branch = matchedBranch ?? currentNode.defaultBranch
  const nextNode = chapter.nodes[branch.targetNodeId]
  const transmissionId = matchedBranch
    ? matchedBranch.confirmationTransmissionId
    : currentNode.defaultBranch.clarificationTransmissionId

  return {
    nextNode,
    transmissionsToPlay: transmissionId ? [transmissionId] : [],
    classifierResult: matchedIntent,
    selectedBranch: matchedBranch ? matchedIntent as string : 'DefaultBranch',
    destinationNodeId: nextNode.id,
    sessionState: {
      ...session,
      currentNodeId: nextNode.id,
      branchHistory: [...session.branchHistory, nextNode.id],
      complete: nextNode.kind === 'ending',
    },
  }
}
/**
 * Advances a dialogue or convergence node without requiring player input.
 * The returned state and history are new values, leaving the supplied session intact.
 */
export function advanceAuto(
  session: SessionState,
  chapter: Chapter_Definition,
): AdvanceResult {
  const currentNode = chapter.nodes[session.currentNodeId]

  if (currentNode.kind !== 'dialogue' && currentNode.kind !== 'convergence') {
    return {
      nextNode: currentNode,
      transmissionsToPlay: [],
      sessionState: {
        ...session,
        branchHistory: [...session.branchHistory],
        complete: currentNode.kind === 'ending' || session.complete,
      },
    }
  }

  const nextNode = chapter.nodes[currentNode.nextNodeId]
  const transmissionsToPlay = currentNode.kind === 'dialogue' && currentNode.variations?.length
    ? currentNode.variations[((session.seed % currentNode.variations.length) + currentNode.variations.length) % currentNode.variations.length]
    : currentNode.transmissions

  return {
    nextNode,
    transmissionsToPlay: [...transmissionsToPlay],
    sessionState: {
      ...session,
      currentNodeId: nextNode.id,
      branchHistory: [...session.branchHistory, nextNode.id],
      complete: nextNode.kind === 'ending',
    },
  }
}
