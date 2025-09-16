import React, { useState } from 'react';
import { Line } from 'react-chartjs-2';
import {
  Chart,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { RandomWalkModel, State, SimulationConfig } from './pandemiaModel';

Chart.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend);

const stateLabels = ['Saudável', 'Doente', 'Morto', 'Imune', 'Vacinado'];
const stateColors = [
  'rgba(54, 162, 235, 0.7)', // Saudável
  'rgba(255, 99, 132, 0.7)', // Doente
  'rgba(80, 80, 80, 0.7)',   // Morto
  'rgba(75, 192, 192, 0.7)', // Imune
  'rgba(255, 206, 86, 0.7)', // Vacinado
];

const App: React.FC = () => {
  const [gridSize, setGridSize] = useState(20);
  const [initialSick, setInitialSick] = useState(3);
  const [generations, setGenerations] = useState(20);
  const [lockdownWeek, setLockdownWeek] = useState<number | undefined>(undefined);
  const [vaccinationWeek, setVaccinationWeek] = useState<number | undefined>(undefined);
  const [vaccinationRate, setVaccinationRate] = useState(0.7);
  const [history, setHistory] = useState<number[][]>([]);

  const runSimulation = () => {
    const config: SimulationConfig = {
      gridSize,
      initialSick,
      generations,
      lockdownWeek,
      vaccinationWeek,
      vaccinationRate,
    };
    const model = new RandomWalkModel(config);
    const result = model.runSimulation(config);
    setHistory(result);
  };

  // Prepara dados para o gráfico
  const chartData = {
    labels: Array.from({ length: generations }, (_, i) => `Semana ${i + 1}`),
    datasets: stateLabels.map((label, idx) => ({
      label,
      data: history.map(week => week[idx]),
      borderColor: stateColors[idx],
      backgroundColor: stateColors[idx],
      fill: false,
      tension: 0.3,
    })),
  };

  const chartOptions = {
    responsive: true,
    plugins: {
      legend: { position: 'top' as const },
      title: { display: true, text: 'Estados da População por Semana' },
    },
  };

  return (
    <div style={{ maxWidth: 800, margin: '40px auto', padding: 20, background: '#fff', borderRadius: 8, boxShadow: '0 2px 8px #ccc' }}>
      <h2>Simulador de Pandemia</h2>
      <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', marginBottom: 24 }}>
        <div>
          <label>Tamanho do Grid:<br />
            <input type="number" value={gridSize} min={5} max={100} onChange={e => setGridSize(Number(e.target.value))} />
          </label>
        </div>
        <div>
          <label>Casos Iniciais:<br />
            <input type="number" value={initialSick} min={1} max={gridSize*gridSize} onChange={e => setInitialSick(Number(e.target.value))} />
          </label>
        </div>
        <div>
          <label>Total de Semanas:<br />
            <input type="number" value={generations} min={1} max={100} onChange={e => setGenerations(Number(e.target.value))} />
          </label>
        </div>
        <div>
          <label>Semana do Lockdown:<br />
            <input type="number" value={lockdownWeek ?? ''} min={1} max={generations} onChange={e => setLockdownWeek(e.target.value ? Number(e.target.value) : undefined)} />
            <small> (deixe vazio para não usar)</small>
          </label>
        </div>
        <div>
          <label>Semana da Vacinação:<br />
            <input type="number" value={vaccinationWeek ?? ''} min={1} max={generations} onChange={e => setVaccinationWeek(e.target.value ? Number(e.target.value) : undefined)} />
            <small> (deixe vazio para não usar)</small>
          </label>
        </div>
        <div>
          <label>Taxa de Vacinação:<br />
            <input type="number" step="0.01" value={vaccinationRate} min={0} max={1} onChange={e => setVaccinationRate(Number(e.target.value))} />
            <small> (0 a 1, ex: 0.7 = 70%)</small>
          </label>
        </div>
      </div>
      <button onClick={runSimulation} style={{ marginBottom: 24, padding: '8px 24px', fontSize: 16 }}>Simular</button>
      {history.length > 0 && (
        <Line data={chartData} options={chartOptions} />
      )}
    </div>
  );
};

export default App;
