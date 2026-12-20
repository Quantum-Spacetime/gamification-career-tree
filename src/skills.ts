import { parseEvidence, parsePasses, parseScores, parseGraduateMethods } from './verification';
import type { Progress } from './verification';

export const skills = [
  {id:'foundations', name:'Quantum Foundations', short:'Foundations', branch:'Core principles', at:[-1,-3.3,1], needs:[], text:'Describe quantum states as vectors, interpret amplitudes as probabilities, and distinguish superposition from a classical mixture.', practice:'Predict the outcome probabilities for a qubit measured in the computational and Hadamard bases.'},
  {id:'operators', name:'States & Operators', short:'States & Operators', branch:'Core principles', at:[-2.9,-1.3,0], needs:['foundations'], text:'Represent observables as Hermitian operators and connect their eigenvectors to the outcomes of a measurement.', practice:'Diagonalize a Pauli operator and write its spectral decomposition.'},
  {id:'measurement', name:'Quantum Measurement', short:'Measurement', branch:'Core principles', at:[1.55,-1.35,0.5], needs:['foundations'], text:'Use the Born rule to predict outcomes and determine the state conditioned on a measurement result.', practice:'Compute the probabilities and post-measurement states for a projective measurement of a qubit.'},
  {id:'dynamics', name:'Quantum Dynamics', short:'Dynamics', branch:'Time evolution', at:[-4.1,0.8,-0.5], needs:['operators'], text:'Use a Hamiltonian to generate unitary time evolution and track how relative phases change.', practice:'Evolve a qubit under a constant Hamiltonian proportional to Pauli Z.'},
  {id:'spin', name:'Spin & Angular Momentum', short:'Spin', branch:'Time evolution', at:[-3.1,2.7,0.1], needs:['dynamics'], text:'Connect commutation relations, angular momentum eigenstates, and spin rotations.', practice:'Predict the probabilities in a sequence of Stern–Gerlach measurements along different axes.'},
  {id:'entanglement', name:'Quantum Entanglement', short:'Entanglement', branch:'Composite systems', at:[0.5,0.8,0.6], needs:['operators','measurement'], text:'Build composite states with tensor products and identify entanglement using the Schmidt decomposition.', practice:'Compute the Schmidt rank and reduced density matrix of a Bell state.'},
  {id:'open', name:'Open Quantum Systems', short:'Open Systems', branch:'Composite systems', at:[3.5,0.8,-0.6], needs:['measurement','entanglement'], text:'Describe reduced dynamics with quantum channels and connect environmental interactions to decoherence.', practice:'Apply a dephasing channel to a superposition and track its off-diagonal density matrix elements.'},
  {id:'information', name:'Quantum Information', short:'Quantum Information', branch:'Composite systems', at:[1.7,3.15,-0.3], needs:['entanglement','open'], text:'Combine entanglement, measurement, and classical communication to reason about quantum protocols.', practice:'Derive the four conditional output states in the quantum teleportation protocol.'},
] as const;
export type Skill = typeof skills[number];
export const canUnlock = (skill:Skill, progress:Set<string>) => skill.needs.every(id=>progress.has(id));
const key = 'astra-quantum-progress-v4';
const previousKey = 'astra-quantum-progress-v3';
const evidenceKey = 'astra-quantum-progress-v2';
const legacyKey = 'astra-quantum-progress-v1';

export function readProgress():Progress {
  const unlocked = new Set<string>(['foundations']);
  let evidence:Progress['evidence'] = {};
  let passes:Progress['passes'] = {};
  let scores:Progress['scores'] = {};
  let graduateMethods:Progress['graduateMethods'] = {};
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? localStorage.getItem(previousKey) ?? localStorage.getItem(evidenceKey) ?? 'null');
    passes = parsePasses(saved?.passes);
    scores = parseScores(saved?.scores);
    graduateMethods = parseGraduateMethods(saved?.graduateMethods);
    const ids:unknown = saved?.unlocked ?? JSON.parse(localStorage.getItem(legacyKey) ?? '[]');
    evidence = parseEvidence(saved?.evidence);
    if (Array.isArray(ids)) for(const skill of skills) {
      if(ids.includes(skill.id) && canUnlock(skill,unlocked)) unlocked.add(skill.id);
    }
  } catch { /* Start with Foundations when storage is unavailable or invalid. */ }
  return {unlocked,evidence,passes,scores,graduateMethods};
}

export function saveProgress(progress:Progress) {
  try {
    localStorage.setItem(key,JSON.stringify({unlocked:[...progress.unlocked],evidence:progress.evidence,passes:progress.passes,scores:progress.scores,graduateMethods:progress.graduateMethods}));
  } catch { /* Session progress remains available. */ }
}
