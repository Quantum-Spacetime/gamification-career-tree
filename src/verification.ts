import type { Skill } from './skills';

type Question = { prompt:string; options:readonly [string,string,string]; answer:number; explanation:string };
const question = (prompt:string, options:Question['options'], answer:number, explanation:string):Question =>
  ({prompt,options,answer,explanation});

export const quizzes:Record<Skill['id'],readonly Question[]> = {
  foundations:[
    question('What is the probability of measuring |1⟩ in (|0⟩ + |1⟩)/√2?', ['0','1/2','1'],1,'The squared amplitude of |1⟩ is (1/√2)² = 1/2.'),
    question('Which X-basis outcome is certain for (|0⟩ + |1⟩)/√2?', ['|+⟩','|−⟩','Neither'],0,'The state is exactly the +1 eigenstate of X.'),
  ],
  operators:[
    question('Which matrix can represent a quantum observable?', ['Any invertible matrix','Any unitary matrix','A Hermitian matrix'],2,'Hermiticity ensures real measurement eigenvalues.'),
    question('What are the eigenvalues of Pauli Z?', ['+1 and −1','0 and 1','+i and −i'],0,'Z acts as +1 on |0⟩ and −1 on |1⟩.'),
  ],
  measurement:[
    question('A qubit has amplitude √3/2 on |0⟩. What is P(0)?', ['√3/2','3/4','1/4'],1,'The Born rule squares the magnitude of the amplitude.'),
    question('A projective Z measurement yields the |1⟩ outcome. What is the conditioned state?', ['The original state','|+⟩','|1⟩'],2,'Projecting onto the one-dimensional outcome subspace and normalizing yields |1⟩.'),
  ],
  dynamics:[
    question('For a constant Hamiltonian H, what evolves a closed system for time t?', ['exp(−iHt/ℏ)','exp(−Ht/ℏ)','Ht/ℏ'],0,'This unitary operator solves the time-dependent Schrödinger equation for constant H.'),
    question('Under a Hamiltonian proportional to Z, what stays fixed in the computational basis?', ['Every relative phase','The measurement populations','The sign of every amplitude'],1,'Z generates phase changes and preserves the squared magnitudes of both amplitudes.'),
  ],
  spin:[
    question('A spin-½ particle is prepared in +z. What is the probability of finding +x?', ['1','0','1/2'],2,'The squared overlap of +z with +x is 1/2.'),
    question('Which commutator is correct for angular momentum?', ['[Jx, Jy] = iℏJz','[Jx, Jy] = 0','[Jx, Jy] = ℏ²'],0,'The angular momentum algebra gives [Jx, Jy] = iℏJz.'),
  ],
  entanglement:[
    question('What is the Schmidt rank of (|00⟩ + |11⟩)/√2?', ['1','2','4'],1,'Two nonzero Schmidt coefficients give rank 2.'),
    question('What is either qubit’s reduced state for this Bell pair?', ['|0⟩⟨0|','|+⟩⟨+|','I/2'],2,'Tracing out the other qubit leaves equal populations and no off-diagonal terms.'),
  ],
  open:[
    question('What does complete dephasing in the computational basis preserve?', ['The diagonal populations','The off-diagonal coherences','Every pure state'],0,'Dephasing leaves diagonal entries intact and sends off-diagonal entries to zero.'),
    question('Which properties define a deterministic quantum channel?', ['Unitary and Hermitian','Completely positive and trace preserving','Positive and trace decreasing'],1,'Complete positivity also applies with an untouched reference, and trace preservation keeps total probability at one.'),
  ],
  information:[
    question('How many classical bits are sent in standard single-qubit teleportation?', ['0','1','2'],2,'The two bits identify one of four Bell measurement outcomes.'),
    question('What shared resource does standard teleportation consume?', ['One maximally entangled qubit pair','One uncorrelated qubit pair','One extra copy of the input'],0,'A Bell pair provides the shared entanglement consumed by the protocol.'),
  ],
};

export type Evidence = { kind:'quiz'; score:number; total:number } |
  { kind:'external'; assessment:string; result:string };
export type Progress = { unlocked:Set<string>; evidence:Record<string,Evidence>; passes:Passes; scores:Scores; graduateMethods:GraduateMethods };

export function parseEvidence(input:unknown):Record<string,Evidence> {
  const valid:Record<string,Evidence> = {};
  if (!input || typeof input!=='object') return valid;
  for(const [id,value] of Object.entries(input)) {
    if (!Object.hasOwn(quizzes,id) || !value || typeof value!=='object') continue;
    const total = quizzes[id as Skill['id']].length;
    if(value.kind==='quiz' && value.score===total && value.total===total){
      valid[id]={kind:'quiz',score:total,total};
    }
    if(value.kind==='external' && typeof value.assessment==='string' && typeof value.result==='string'){
      const assessment=value.assessment.trim().slice(0,100), result=value.result.trim().slice(0,60);
      if(assessment && result) valid[id]={kind:'external',assessment,result};
    }
  }
  return valid;
}

export const levels = [
  {id:'rookie', name:'Rookie', description:'Recall the basic idea.'},
  {id:'undergraduate', name:'Undergraduate', description:'Pass the research speed run.'},
  {id:'graduate', name:'Graduate Student', description:'Pass the formal unlock examination.'},
  {id:'phd', name:'PhD Level', description:'Work through a research-style problem.'},
  {id:'professor', name:'Professor Level', description:'Develop and defend a general argument.'},
  {id:'feynman', name:'Feynman / Witten Level', description:'Reconstruct the idea from a different viewpoint.'},
] as const;
export type Level = typeof levels[number]['id'];
export type ExamLevel = 'rookie'|'undergraduate'|'graduate';
export type GraduateMethods=Partial<Record<Skill['id'],'ai'|'guided'>>;
export function parseGraduateMethods(value:unknown):GraduateMethods {
  const valid:GraduateMethods={};
  if(value&&typeof value==='object') for(const [id,method] of Object.entries(value)){
    if(Object.hasOwn(quizzes,id)&&(method==='ai'||method==='guided')) valid[id as Skill['id']]=method;
  }
  return valid;
}
export type Scores = Partial<Record<Skill['id'],Partial<Record<Level,number>>>>;
export function parseScores(input:unknown):Scores {
  const valid:Scores={};
  if(!input || typeof input!=='object') return valid;
  for(const [id,value] of Object.entries(input)){
    if(!Object.hasOwn(quizzes,id) || !value || typeof value!=='object') continue;
    const scores:Partial<Record<Level,number>>={};
    for(const level of levels){
      const score=value[level.id];
      if(typeof score==='number' && Number.isFinite(score) && score>=0 && score<=100) scores[level.id]=score;
    }
    valid[id as Skill['id']]=scores;
  }
  return valid;
}
export type Passes = Partial<Record<Skill['id'],Partial<Record<ExamLevel,true>>>>;

export const isExam = (level:Level):level is ExamLevel =>
  level==='rookie' || level==='undergraduate' || level==='graduate';

const graduate:Record<Skill['id'],readonly Question[]> = {
  foundations:[
    question('A qubit has ρ = (I + 0.6X + 0.8Z)/2. What is Tr(ρ²)?',['0.5','0.82','1'],2,'The Bloch vector has unit norm, so Tr(ρ²) = (1 + |r|²)/2 = 1.'),
    question('For ρ = (I + 0.6X + 0.8Z)/2, what is P(+1) when measuring (X + Z)/√2?',['(1 + 1.4/√2)/2','(1 + 0.14)/2','1.4/√2'],0,'Take the scalar product of the Bloch vector with the unit measurement axis, then convert the expectation to a probability.'),
  ],
  operators:[
    question('For A = 2I + X + Z, what is the projector onto its larger eigenvalue?',['(I + X + Z)/2','(I + (X + Z)/√2)/2','(X + Z)/√2'],1,'The traceless part squares to 2I. Normalize it to eigenvalues ±1 before forming the projector.'),
    question('What is [X + Z, X − Z]?',['−4iY','4Y','4iY'],2,'The cross terms are −[X,Z] + [Z,X] = 4iY.'),
  ],
  measurement:[
    question('For a two-outcome POVM with E₊ = (I + ηZ)/2 on ρ = (I + r·σ)/2, what is P(+)?',['(1 + ηr_z)/2','(1 + η²r_z)/2','η(1 + r_z)/2'],0,'P(+) = Tr(E₊ρ). Only the identity and matching Z terms survive the trace.'),
    question('Which information does E₊ determine on its own?',['The conditioned state for every implementation','The outcome probability only','The unique Kraus operator'],1,'Different instruments can share a POVM while producing different conditioned states.'),
  ],
  dynamics:[
    question('A qubit evolves under H = ℏΩX/2 from |0⟩. What is P(1) at time t?',['sin²(Ωt)','cos²(Ωt/2)','sin²(Ωt/2)'],2,'Expand the exponential using X² = I. The |1⟩ amplitude is −i sin(Ωt/2).'),
    question('If H(t) = ℏΩ(t)X/2 for all t, how does time ordering enter?',['It can be omitted because all H(t) commute','It adds a Y term','It can be omitted only if Ω is constant'],0,'Hamiltonians at all times are scalar multiples of X, so the propagator depends on the integral of Ω.'),
  ],
  spin:[
    question('What are the possible total j values for spin 1 coupled to spin 1/2?',['1/2 and 3/2','0 and 1','1 and 2'],0,'Angular momentum addition runs from |j₁ − j₂| to j₁ + j₂ in unit steps.'),
    question('For two spins 1/2, what is S₁·S₂ in the singlet sector?',['+ℏ²/4','−3ℏ²/4','−ℏ²/2'],1,'Use 2S₁·S₂ = J² − S₁² − S₂² and J² = 0 for the singlet.'),
  ],
  entanglement:[
    question('For √0.8|00⟩ + √0.2|11⟩, what is the entanglement entropy in bits?',['h₂(√0.2)','h₂(0.2)','1'],1,'The reduced eigenvalues are the squared Schmidt coefficients, 0.8 and 0.2.'),
    question('What is the lowest eigenvalue of the partial transpose of that same pure state?',['−0.2','−0.8','−0.4'],2,'The cross terms form a two-dimensional block with eigenvalues ±√(0.8·0.2).'),
  ],
  open:[
    question('Amplitude damping with strength γ acts on ρ. What is the output excited-state population?',['(1−γ)ρ₁₁','ρ₁₁ + γρ₀₀','√(1−γ)ρ₁₁'],0,'The no-jump amplitude is √(1−γ), which squares when computing the population.'),
    question('What happens to ρ₀₁ in the same channel?',['It remains fixed','It becomes √(1−γ)ρ₀₁','It becomes (1−γ)ρ₀₁'],1,'Only the no-jump Kraus term contributes and only one of its factors acts on the excited state.'),
  ],
  information:[
    question('In ideal teleportation, the receiver ignores the two classical bits. What is the resulting single-qubit channel?',['Identity','Dephasing in Z','Completely depolarizing'],2,'The four uncorrected Pauli branches occur equally often. Their average produces I/2.'),
    question('How do you check that ideal teleportation preserves correlations with a reference?',['Apply the effective channel to one half of a Bell pair and recover the same joint state','Test the protocol only on |0⟩','Check only that the reference marginal is fixed'],0,'The Bell-pair test determines the channel by its Choi state. An unchanged reference marginal alone says nothing about the joint correlations.'),
  ],
};

const additional:Record<Skill['id'],readonly Question[]> = {
  foundations:[
    question('Which Bloch vector represents a pure state?', ['(0,0,0)','(0,0,1)','(0,0,0.5)'],1,'Pure qubit states have unit Bloch norm.'),
    question('What is the purity of I/2?', ['1','1/4','1/2'],2,'Both eigenvalues equal one half.'),
  ],
  operators:[
    question('What is X squared?', ['I','Z','0'],0,'Both eigenvalues of X square to one.'),
    question('What is the upper Z eigenprojector?', ['Z','(I+Z)/2','X/2'],1,'The projector acts as one on the positive eigenspace and zero on the negative one.'),
  ],
  measurement:[
    question('What is the sum of all projective effects?', ['I','0','The input state'],0,'Completeness ensures probabilities sum to one.'),
    question('What happens to Z-basis coherence after an unobserved Z measurement?', ['It doubles','It remains fixed','It vanishes'],2,'Orthogonal projected branches remove off-diagonal entries.'),
  ],
  dynamics:[
    question('Which property is preserved by a unitary?', ['Inner products','Every component phase','Every observable expectation'],0,'U†U=I preserves inner products.'),
    question('For H proportional to identity, what changes?', ['Population','Global phase','Purity'],1,'Evolution is a global phase.'),
  ],
  spin:[
    question('How many states are in a j=1 multiplet?', ['1','2','3'],2,'The dimension is 2j+1.'),
    question('What is the magnitude of the spin-½ Casimir in units of ℏ²?', ['1/2','3/4','1'],1,'j(j+1)=3/4.'),
  ],
  entanglement:[
    question('Which Schmidt rank means a pure state is separable?', ['1','2','0'],0,'A single Schmidt term is a product.'),
    question('How many ebits are in a Bell pair?', ['0','1/2','1'],2,'Its reduced entropy is one bit.'),
  ],
  open:[
    question('What is the Kraus completeness sum for a trace-preserving map?', ['0','I','ρ'],1,'The adjoint products sum to identity.'),
    question('Complete Z dephasing sends the positive superposition to what?', ['I/2','|0⟩','|+⟩'],0,'The diagonal entries survive while coherence vanishes.'),
  ],
  information:[
    question('How many equiprobable Bell outcomes appear in ideal teleportation?', ['2','4','8'],1,'Two qubits have a four-dimensional Bell basis.'),
    question('Can a unitary clone every unknown pure state?', ['Yes','Only if entangled','No'],2,'Inner-product preservation forbids universal cloning.'),
  ],
};

export function examQuestions(skill:Skill, level:ExamLevel):readonly Question[]{
  if(level==='graduate') return graduate[skill.id];
  if(level==='rookie') return [quizzes[skill.id][0],additional[skill.id][0]];
  return [...quizzes[skill.id],...additional[skill.id]];
}

export const challenges:Record<Skill['id'],readonly [string,string,string]> = {
  foundations:[
    'Design a finite-sample qubit tomography experiment. Derive error bars and explain how you enforce positivity.',
    'Prove the equivalence between pure states, rank-one density matrices, and extremal density matrices.',
    'Reconstruct the qubit state space from operational assumptions. Identify an assumption whose removal changes the geometry.',
  ],
  operators:[
    'Jointly estimate two noncommuting Pauli observables on repeated preparations. Compare the variance with separate measurements.',
    'Prove the finite-dimensional spectral theorem for Hermitian operators and explain how degeneracies affect measurements.',
    'Reconstruct the algebra of qubit observables from sequential experiments and identify where noncommutativity enters.',
  ],
  measurement:[
    'Construct two instruments realizing the same POVM and quantify their different disturbances on a Bell pair.',
    'Derive a finite-dimensional Naimark dilation and characterize what freedom remains in the ancilla construction.',
    'Compare equivalent measurement predictions in the instrument, dilation, and state-update pictures. Identify their shared invariant.',
  ],
  dynamics:[
    'Use a Magnus expansion to bound the leading correction for a driven qubit with noncommuting controls.',
    'Derive the interaction picture and establish a regime where the rotating-wave approximation has small error.',
    'Recover unitary time evolution from continuous symmetry and explain how the Hamiltonian changes under a change of frame.',
  ],
  spin:[
    'Calculate the spectrum of two coupled spin-1 particles with isotropic exchange plus a weak axial perturbation.',
    'Derive angular momentum addition from irreducible SU(2) representations and verify the dimensions for arbitrary j₁ and j₂.',
    'Explain spin-½ by relating SU(2) to spatial rotations. Derive a measurable signature of the double cover.',
  ],
  entanglement:[
    'Construct a two-qubit entanglement witness and derive its robustness to white noise and measurement uncertainty.',
    'Prove the pure-state LOCC conversion criterion using majorization and work through a nontrivial example.',
    'Derive the entropy of entanglement from the asymptotic rates of concentration and dilution. State the assumptions.',
  ],
  open:[
    'Fit a qubit noise model to independent relaxation and dephasing data. Propose a test of the Markov approximation.',
    'Construct a Stinespring dilation from a Kraus representation and characterize the minimal environment dimension.',
    'Relate the channel, environment, and continuous-time descriptions of dissipation. Explain when they stop being interchangeable.',
  ],
  information:[
    'Analyze teleportation through a noisy entangled resource. Derive the effective channel and a fidelity threshold.',
    'Derive the Choi correspondence and use it to prove the equivalence of two single-qubit channel descriptions.',
    'Recast teleportation as channel-state duality and derive an information-theoretic limitation of the protocol.',
  ],
};

export function parsePasses(input:unknown):Passes {
  const valid:Passes={};
  if(!input || typeof input!=='object') return valid;
  for(const [id,value] of Object.entries(input)){
    if(!Object.hasOwn(quizzes,id) || !value || typeof value!=='object') continue;
    const earned:Partial<Record<ExamLevel,true>>={};
    for(const level of ['rookie','undergraduate','graduate'] as const){
      if(value[level]===true) earned[level]=true;
    }
    valid[id as Skill['id']]=earned;
  }
  return valid;
}

export const overviews:Record<Skill['id'],string> = {
  foundations:'Use state vectors for coherent preparations and density matrices for mixtures. For an orthonormal measurement basis, square each projected amplitude to obtain the outcome probability.',
  operators:'Hermitian observables have real eigenvalues and orthogonal eigenspaces. For example, Z gives +1 on |0⟩ and −1 on |1⟩.',
  measurement:'Compute outcome probabilities with the Born rule. For a projective measurement, project the input state onto the outcome subspace and normalize it.',
  dynamics:'For a closed system with constant H, apply exp(−iHt/ℏ). In the energy basis, this changes phases while preserving populations.',
  spin:'Spin components along different axes have different eigenbases. Sequential measurement probabilities come from squared overlaps between those bases.',
  entanglement:'For bipartite pure states, Schmidt rank greater than one signals entanglement. To describe one subsystem, trace out the other.',
  open:'A quantum channel describes reduced evolution. Computational-basis dephasing suppresses off-diagonal entries while leaving populations unchanged.',
  information:'Standard qubit teleportation consumes a Bell pair and uses two classical bits. The receiver uses those bits to select the Pauli correction.',
};
