import React, { useState, useEffect, useRef } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Play, Pause, RotateCcw, Settings } from 'lucide-react';

// Genetic Algorithm utilities
class GeneticAlgorithm {
  constructor(cities, config = {}) {
    this.cities = cities;
    this.populationSize = config.populationSize || 50;
    this.mutationRate = config.mutationRate || 0.02;
    this.crossoverRate = config.crossoverRate || 0.8;
    this.eliteSize = config.eliteSize || 5;
    
    this.population = this.initializePopulation();
    this.generation = 0;
    this.fitnessHistory = [];
  }

  // Initialize population with random permutations of city indices
  initializePopulation() {
    const population = [];
    for (let i = 0; i < this.populationSize; i++) {
      const route = Array.from({length: this.cities.length}, (_, i) => i);
      // Fisher-Yates shuffle
      for (let j = route.length - 1; j > 0; j--) {
        const k = Math.floor(Math.random() * (j + 1));
        [route[j], route[k]] = [route[k], route[j]];
      }
      population.push(route);
    }
    return population;
  }

  // Calculate total distance for a route (fitness function)
  calculateDistance(route) {
    let totalDistance = 0;
    for (let i = 0; i < route.length; i++) {
      const cityA = this.cities[route[i]];
      const cityB = this.cities[route[(i + 1) % route.length]]; // Return to start
      totalDistance += Math.sqrt(
        Math.pow(cityA.x - cityB.x, 2) + Math.pow(cityA.y - cityB.y, 2)
      );
    }
    return totalDistance;
  }

  // Tournament selection - select best individual from random subset
  tournamentSelection(tournamentSize = 5) {
    const tournament = [];
    for (let i = 0; i < tournamentSize; i++) {
      const randomIndex = Math.floor(Math.random() * this.population.length);
      tournament.push(this.population[randomIndex]);
    }
    
    return tournament.reduce((best, current) => 
      this.calculateDistance(current) < this.calculateDistance(best) ? current : best
    );
  }

  // Order crossover (OX) - preserves relative order of cities
  orderCrossover(parent1, parent2) {
    const size = parent1.length;
    const start = Math.floor(Math.random() * size);
    const end = start + Math.floor(Math.random() * (size - start));
    
    const child = new Array(size).fill(-1);
    
    // Copy substring from parent1
    for (let i = start; i <= end; i++) {
      child[i] = parent1[i];
    }
    
    // Fill remaining positions with parent2's order
    let parent2Index = 0;
    for (let i = 0; i < size; i++) {
      if (child[i] === -1) {
        while (child.includes(parent2[parent2Index])) {
          parent2Index++;
        }
        child[i] = parent2[parent2Index];
        parent2Index++;
      }
    }
    
    return child;
  }

  // Swap mutation - randomly swap two cities
  mutate(route) {
    const mutated = [...route];
    if (Math.random() < this.mutationRate) {
      const i = Math.floor(Math.random() * route.length);
      const j = Math.floor(Math.random() * route.length);
      [mutated[i], mutated[j]] = [mutated[j], mutated[i]];
    }
    return mutated;
  }

  // Evolve population by one generation
  evolveGeneration() {
    // Calculate fitness for current population and sort by fitness
    const fitnessPopulation = this.population.map(route => ({
      route,
      fitness: this.calculateDistance(route)
    })).sort((a, b) => a.fitness - b.fitness);

    // Record best fitness
    this.fitnessHistory.push({
      generation: this.generation,
      bestFitness: fitnessPopulation[0].fitness,
      avgFitness: fitnessPopulation.reduce((sum, ind) => sum + ind.fitness, 0) / fitnessPopulation.length
    });

    const newPopulation = [];
    
    // Elitism - keep best individuals
    for (let i = 0; i < this.eliteSize; i++) {
      newPopulation.push([...fitnessPopulation[i].route]);
    }

    // Generate rest of population through crossover and mutation
    while (newPopulation.length < this.populationSize) {
      const parent1 = this.tournamentSelection();
      const parent2 = this.tournamentSelection();
      
      let child;
      if (Math.random() < this.crossoverRate) {
        child = this.orderCrossover(parent1, parent2);
      } else {
        child = [...parent1];
      }
      
      child = this.mutate(child);
      newPopulation.push(child);
    }

    this.population = newPopulation;
    this.generation++;
    
    return this.getBestRoute();
  }

  // Get current best route
  getBestRoute() {
    let bestRoute = this.population[0];
    let bestDistance = this.calculateDistance(bestRoute);

    for (const route of this.population) {
      const distance = this.calculateDistance(route);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestRoute = route;
      }
    }

    return { route: bestRoute, distance: bestDistance };
  }
}

// Canvas component for drawing the TSP visualization
const TSPCanvas = ({ cities, bestRoute, width = 600, height = 400 }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    
    // Clear canvas
    ctx.clearRect(0, 0, width, height);
    
    // Draw cities
    ctx.fillStyle = '#3b82f6';
    cities.forEach((city, index) => {
      ctx.beginPath();
      ctx.arc(city.x, city.y, 6, 0, 2 * Math.PI);
      ctx.fill();
      
      // Draw city labels
      ctx.fillStyle = '#1f2937';
      ctx.font = '12px Arial';
      ctx.fillText(index.toString(), city.x + 8, city.y + 4);
      ctx.fillStyle = '#3b82f6';
    });

    // Draw best route
    if (bestRoute && bestRoute.length > 0) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      
      const startCity = cities[bestRoute[0]];
      ctx.moveTo(startCity.x, startCity.y);
      
      for (let i = 1; i < bestRoute.length; i++) {
        const city = cities[bestRoute[i]];
        ctx.lineTo(city.x, city.y);
      }
      
      // Return to start
      ctx.lineTo(startCity.x, startCity.y);
      ctx.stroke();
    }
  }, [cities, bestRoute, width, height]);

  return (
    <canvas 
      ref={canvasRef} 
      width={width} 
      height={height}
      className="border border-gray-300 rounded"
    />
  );
};

// Settings panel component
const SettingsPanel = ({ config, onConfigChange, onReset, isOpen, onToggle }) => {
  if (!isOpen) {
    return (
      <button
        onClick={onToggle}
        className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded"
      >
        <Settings size={16} />
        Settings
      </button>
    );
  }

  return (
    <div className="bg-gray-50 p-4 rounded border">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold">Algorithm Settings</h3>
        <button onClick={onToggle} className="text-gray-500 hover:text-gray-700">×</button>
      </div>
      
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Number of Cities</label>
          <input
            type="range"
            min="5"
            max="25"
            value={config.numCities}
            onChange={(e) => onConfigChange({ ...config, numCities: parseInt(e.target.value) })}
            className="w-full"
          />
          <span className="text-xs text-gray-600">{config.numCities}</span>
        </div>
        
        <div>
          <label className="block text-sm font-medium mb-1">Population Size</label>
          <input
            type="range"
            min="20"
            max="200"
            step="10"
            value={config.populationSize}
            onChange={(e) => onConfigChange({ ...config, populationSize: parseInt(e.target.value) })}
            className="w-full"
          />
          <span className="text-xs text-gray-600">{config.populationSize}</span>
        </div>
        
        <div>
          <label className="block text-sm font-medium mb-1">Mutation Rate</label>
          <input
            type="range"
            min="0.01"
            max="0.1"
            step="0.01"
            value={config.mutationRate}
            onChange={(e) => onConfigChange({ ...config, mutationRate: parseFloat(e.target.value) })}
            className="w-full"
          />
          <span className="text-xs text-gray-600">{(config.mutationRate * 100).toFixed(0)}%</span>
        </div>
        
        <div>
          <label className="block text-sm font-medium mb-1">Crossover Rate</label>
          <input
            type="range"
            min="0.5"
            max="1.0"
            step="0.05"
            value={config.crossoverRate}
            onChange={(e) => onConfigChange({ ...config, crossoverRate: parseFloat(e.target.value) })}
            className="w-full"
          />
          <span className="text-xs text-gray-600">{(config.crossoverRate * 100).toFixed(0)}%</span>
        </div>
        
        <button
          onClick={onReset}
          className="w-full px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
        >
          Apply & Reset
        </button>
      </div>
    </div>
  );
};

// Main App component
const App = () => {
  const [config, setConfig] = useState({
    numCities: 12,
    populationSize: 50,
    mutationRate: 0.02,
    crossoverRate: 0.8
  });
  
  const [cities, setCities] = useState([]);
  const [ga, setGA] = useState(null);
  const [bestRoute, setBestRoute] = useState(null);
  const [isRunning, setIsRunning] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [fitnessData, setFitnessData] = useState([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const intervalRef = useRef(null);

  // Generate random cities
  const generateCities = (numCities) => {
    const newCities = [];
    const margin = 30;
    const width = 600 - 2 * margin;
    const height = 400 - 2 * margin;
    
    for (let i = 0; i < numCities; i++) {
      newCities.push({
        x: margin + Math.random() * width,
        y: margin + Math.random() * height
      });
    }
    return newCities;
  };

  // Initialize or reset the simulation
  const initializeSimulation = () => {
    const newCities = generateCities(config.numCities);
    setCities(newCities);
    
    const newGA = new GeneticAlgorithm(newCities, config);
    setGA(newGA);
    
    const initialBest = newGA.getBestRoute();
    setBestRoute(initialBest.route);
    setGeneration(0);
    setFitnessData([{
      generation: 0,
      bestFitness: initialBest.distance,
      avgFitness: initialBest.distance
    }]);
  };

  // Evolution step
  const evolveStep = () => {
    if (!ga) return;
    
    const result = ga.evolveGeneration();
    setBestRoute(result.route);
    setGeneration(ga.generation);
    setFitnessData([...ga.fitnessHistory]);
  };

  // Start/stop animation
  const toggleAnimation = () => {
    if (isRunning) {
      clearInterval(intervalRef.current);
      setIsRunning(false);
    } else {
      intervalRef.current = setInterval(evolveStep, 100); // 10 FPS
      setIsRunning(true);
    }
  };

  // Reset simulation
  const resetSimulation = () => {
    clearInterval(intervalRef.current);
    setIsRunning(false);
    initializeSimulation();
  };

  // Initialize on component mount
  useEffect(() => {
    initializeSimulation();
    return () => clearInterval(intervalRef.current);
  }, []);

  // Handle config changes
  const handleConfigChange = (newConfig) => {
    setConfig(newConfig);
  };

  const handleReset = () => {
    clearInterval(intervalRef.current);
    setIsRunning(false);
    setSettingsOpen(false);
    setTimeout(initializeSimulation, 100); // Small delay to ensure state is clean
  };

  const currentBestDistance = bestRoute && cities.length > 0 
    ? Math.round(new GeneticAlgorithm(cities).calculateDistance(bestRoute))
    : 0;

  return (
    <div className="max-w-7xl mx-auto p-6 bg-white">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          Traveling Salesman Problem - Genetic Algorithm
        </h1>
        <p className="text-gray-600">
          Watch a genetic algorithm evolve to find the shortest path through all cities
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Visualization Panel */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg shadow-sm border p-4">
            <div className="mb-4">
              <TSPCanvas cities={cities} bestRoute={bestRoute} />
            </div>
            
            {/* Controls */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  onClick={toggleAnimation}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                >
                  {isRunning ? <Pause size={16} /> : <Play size={16} />}
                  {isRunning ? 'Pause' : 'Start'}
                </button>
                
                <button
                  onClick={resetSimulation}
                  className="flex items-center gap-2 px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
                >
                  <RotateCcw size={16} />
                  Reset
                </button>
                
                <SettingsPanel
                  config={config}
                  onConfigChange={handleConfigChange}
                  onReset={handleReset}
                  isOpen={settingsOpen}
                  onToggle={() => setSettingsOpen(!settingsOpen)}
                />
              </div>
              
              <div className="text-sm text-gray-600">
                <span className="font-medium">Generation:</span> {generation} | 
                <span className="font-medium"> Best Distance:</span> {currentBestDistance}
              </div>
            </div>
          </div>
        </div>

        {/* Fitness Chart Panel */}
        <div className="space-y-4">
          <div className="bg-white rounded-lg shadow-sm border p-4">
            <h3 className="text-lg font-semibold mb-4">Fitness Over Generations</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={fitnessData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="generation" />
                  <YAxis />
                  <Tooltip />
                  <Line 
                    type="monotone" 
                    dataKey="bestFitness" 
                    stroke="#ef4444" 
                    strokeWidth={2}
                    name="Best Fitness"
                  />
                  <Line 
                    type="monotone" 
                    dataKey="avgFitness" 
                    stroke="#94a3b8" 
                    strokeWidth={1}
                    name="Average Fitness"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Algorithm Info */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="text-lg font-semibold mb-3">Algorithm Components</h3>
            <div className="space-y-2 text-sm">
              <div><strong>Selection:</strong> Tournament selection picks the best from random subsets</div>
              <div><strong>Crossover:</strong> Order crossover preserves city sequence relationships</div>
              <div><strong>Mutation:</strong> Randomly swaps two cities to explore new solutions</div>
              <div><strong>Elitism:</strong> Best solutions are preserved across generations</div>
            </div>
          </div>

          <div className="bg-blue-50 rounded-lg p-4">
            <h3 className="text-lg font-semibold mb-2 text-blue-900">Current Stats</h3>
            <div className="space-y-1 text-sm text-blue-800">
              <div>Cities: {cities.length}</div>
              <div>Population: {config.populationSize}</div>
              <div>Mutation Rate: {(config.mutationRate * 100).toFixed(0)}%</div>
              <div>Generation: {generation}</div>
              <div>Best Distance: {currentBestDistance}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
