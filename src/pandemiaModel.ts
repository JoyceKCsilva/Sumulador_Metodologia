export enum State {
  healthy = 0,
  sick = 1,
  dead = 2,
  immune = 3,
  vaccinated = 4,
}

export interface Individual {
  state: State;
}

export interface SimulationConfig {
  gridSize: number;
  initialSick: number;
  generations: number;
  lockdownWeek?: number;
  vaccinationWeek?: number;
  vaccinationRate?: number; // percentual de saudáveis vacinados
}

/**
 * Matriz de Probabilidade ÚNICA.
 * Governa a progressão da doença em si. As intervenções não mudam
 * a biologia do vírus, apenas as interações e o estado das pessoas.
 */
const defaultTransitionProbabilities: number[][] = [
  [0.9, 0.05, 0.0, 0.05, 0.0],    // Healthy
  [0.1, 0.65, 0.15, 0.1, 0.0],    // Sick
  [0.0, 0.0, 1.0, 0.0, 0.0],      // Dead (estado final)
  [0.03, 0.0, 0.0, 0.97, 0.0],    // Immune
  [0.04, 0.039, 0.001, 0.0, 0.92], // Vaccinated
];


export class RandomWalkModel {
  gridSize: number;
  population: Individual[][];
  nextPopulation: Individual[][];
  transitionProbabilities: number[][];
  contagionFactor: number;

  constructor(config: SimulationConfig) {
    this.gridSize = config.gridSize;
    this.population = [];
    this.nextPopulation = [];
    this.transitionProbabilities = defaultTransitionProbabilities;
    this.contagionFactor = 0.7; // Valor padrão

    for (let i = 0; i < this.gridSize; i++) {
      this.population.push([]);
      this.nextPopulation.push([]);
      for (let j = 0; j < this.gridSize; j++) {
        this.population[i].push({ state: State.healthy });
        this.nextPopulation[i].push({ state: State.healthy });
      }
    }
    this.initializePopulation(config.initialSick);
  }

  initializePopulation(initialSick: number) {
    const positions = [];
    for (let i = 0; i < this.gridSize; i++) {
      for (let j = 0; j < this.gridSize; j++) {
        positions.push([i, j]);
      }
    }
    const sickPositions = positions.sort(() => Math.random() - 0.5).slice(0, initialSick);
    sickPositions.forEach(([i, j]) => {
      this.population[i][j].state = State.sick;
      this.nextPopulation[i][j].state = State.sick;
    });
  }

  applyVaccination(rate: number) {
    const healthyPositions: [number, number][] = [];
    for (let i = 0; i < this.gridSize; i++) {
      for (let j = 0; j < this.gridSize; j++) {
        if (this.population[i][j].state === State.healthy) {
          healthyPositions.push([i, j]);
        }
      }
    }
    const toVaccinate = Math.floor(rate * healthyPositions.length);
    const selected = healthyPositions.sort(() => Math.random() - 0.5).slice(0, toVaccinate);
    selected.forEach(([i, j]) => {
      // Muda o estado para vacinado na população principal, que será a base para a próxima geração
      this.population[i][j].state = State.vaccinated;
    });
  }

  individualTransition(i: number, j: number) {
    const individual = this.population[i][j];
    // Mortos não mudam de estado
    if (individual.state === State.dead) {
      return;
    }

    // Saudáveis podem ser infectados por contato
    if (individual.state === State.healthy) {
      this.computeSocialInteractions(i, j);
    }

    // Sorteio de progressão de estado para todos (exceto mortos)
    const probabilities = this.transitionProbabilities[this.nextPopulation[i][j].state];
    let number = Math.random();
    let cumulative = 0;
    for (let idx = 0; idx < probabilities.length; idx++) {
      cumulative += probabilities[idx];
      if (number <= cumulative) {
        this.nextPopulation[i][j].state = idx as State;
        break;
      }
    }
  }

  computeSickContact(individual: Individual, neighbour: Individual) {
    if (neighbour.state === State.sick && Math.random() < this.contagionFactor) {
      individual.state = State.sick;
    }
  }

  computeSocialInteractions(i: number, j: number) {
    for (let x = Math.max(0, i - 1); x <= Math.min(this.gridSize - 1, i + 1); x++) {
      for (let y = Math.max(0, j - 1); y <= Math.min(this.gridSize - 1, j + 1); y++) {
        if (x === i && y === j) continue;
        const neighbour = this.population[x][y];
        if (neighbour.state === State.sick) {
          this.computeSickContact(this.nextPopulation[i][j], neighbour);
        }
      }
    }
  }

  /**
   * LÓGICA DE GERAÇÃO E INTERVENÇÃO SIMPLIFICADA E CORRIGIDA
   */
  nextGeneration(week: number, config: SimulationConfig) {
    // 1. Define o fator de contágio baseado no lockdown
    let currentContagionFactor = 0.7; // Fator padrão
    if (config.lockdownWeek !== undefined && week >= config.lockdownWeek) {
      currentContagionFactor = 0.3; // Lockdown reduz o contágio
    }
    this.contagionFactor = currentContagionFactor;
    
    // A matriz de probabilidade da doença em si NUNCA MUDA.
    this.transitionProbabilities = defaultTransitionProbabilities;

    // 2. Aplica a vacinação na semana específica (muda o estado dos indivíduos)
    if (config.vaccinationWeek !== undefined && week === config.vaccinationWeek && config.vaccinationRate) {
      this.applyVaccination(config.vaccinationRate);
    }
    
    // 3. Prepara a matriz da próxima geração com base na população atual (que pode ter sido vacinada)
    for (let i = 0; i < this.gridSize; i++) {
        for (let j = 0; j < this.gridSize; j++) {
            this.nextPopulation[i][j].state = this.population[i][j].state;
        }
    }

    // 4. Calcula as transições para cada indivíduo
    for (let i = 0; i < this.gridSize; i++) {
      for (let j = 0; j < this.gridSize; j++) {
        this.individualTransition(i, j);
      }
    }

    // 5. Atualiza a população principal com os novos estados calculados
    for (let i = 0; i < this.gridSize; i++) {
      for (let j = 0; j < this.gridSize; j++) {
        this.population[i][j].state = this.nextPopulation[i][j].state;
      }
    }
  }

  report(): number[] {
    const counts = [0, 0, 0, 0, 0];
    for (let i = 0; i < this.gridSize; i++) {
      for (let j = 0; j < this.gridSize; j++) {
        counts[this.population[i][j].state]++;
      }
    }
    return counts;
  }

  runSimulation(config: SimulationConfig): number[][] {
    const history: number[][] = [];
    // Zera a população para uma nova simulação
  // Linha removida: não deve resetar o estado do objeto
    
    for (let week = 0; week < config.generations; week++) {
      this.nextGeneration(week, config);
      history.push(this.report());
    }
    return history;
  }
}