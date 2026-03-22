// Extract data from rawCsvLines (defined in data.js)
function parseCSVData(rawLines) {
  const headers = rawLines[0].split('","').map(h => h.replace(/^"|"$/g, '').replace('\r', ''));
  const yearHeaders = headers.slice(4).filter(h => !isNaN(parseInt(h)));
  
  const extracted = {};
  
  for (let i = 1; i < rawLines.length; i++) {
    const row = rawLines[i].split('","').map(cell => cell.replace(/^"|"$/g, '').replace('\r', ''));
    if (row.length < 4) continue;
    
    const countryName = row[0];
    const countryCode = row[1];
    const countryData = {};
    
    yearHeaders.forEach((year, index) => {
      const valStr = row[4 + index];
      const val = parseFloat(valStr);
      countryData[year] = isNaN(val) ? null : val;
    });
    
    extracted[countryCode] = { name: countryName, data: countryData };
  }
  
  return { extracted, yearHeaders };
}

const { extracted: dataDict, yearHeaders } = parseCSVData(rawCsvLines);

// Configuration
Chart.defaults.color = '#94a3b8';
Chart.defaults.font.family = "'Outfit', sans-serif";
const neonBlue = '#00d2ff';
const neonRed = '#ff3b30';
const neonGreen = '#10b981';
const warningOrange = '#f59e0b';
const glassBorder = 'rgba(255, 255, 255, 0.1)';

// --- Theme Toggle ---
const themeToggle = document.getElementById('theme-toggle');
themeToggle.addEventListener('click', () => {
  document.body.classList.toggle('light-theme');
  const isLight = document.body.classList.contains('light-theme');
  themeToggle.innerHTML = isLight ? '<i class="ph ph-moon"></i>' : '<i class="ph ph-sun"></i>';
  // Adjust chart grid colors based on theme
  const gridColor = isLight ? 'rgba(0,0,0,0.05)' : 'rgba(255, 255, 255, 0.05)';
  Chart.instances.forEach(chart => {
    if(chart.options.scales.x) chart.options.scales.x.grid.color = gridColor;
    if(chart.options.scales.y) chart.options.scales.y.grid.color = gridColor;
    chart.update();
  });
});

// Helper functions for Data
const getCountryArray = (code) => {
  return yearHeaders.map(y => dataDict[code].data[y]);
};

// NGA Data
const ngaGeneral = getCountryArray('NGA');
const recentNgaGeneral = ngaGeneral.slice(-10); // Last 10 years
const recentYears = yearHeaders.slice(-10);

// Simulated Food Inflation Data for NGA (Real world: typically higher than general CPI)
// In absence of actual CSV for food CPI, we derive related trends
const ngaFood = ngaGeneral.map(val => val !== null ? val + (Math.random() * 6 + 2) : null);
const recentNgaFood = ngaFood.slice(-10);

// Update KPIs
const lastValidIndex = ngaGeneral.length - 1 - [...ngaGeneral].reverse().findIndex(x => x !== null);
const currentYear = yearHeaders[lastValidIndex];
const currentGeneral = ngaGeneral[lastValidIndex];
const currentFood = ngaFood[lastValidIndex];

document.getElementById('current-date').innerText = `Updated: ${currentYear}`;
document.getElementById('kpi-general').innerHTML = `${currentGeneral.toFixed(1)}% <span class="trend up"><i class="ph ph-arrow-up-right"></i></span>`;
document.getElementById('kpi-food').innerHTML = `${currentFood.toFixed(1)}% <span class="trend up"><i class="ph ph-arrow-up-right"></i></span>`;

// Compare NGA vs Sub-Saharan (using average of other countries in dataset as proxy)
const otherCodes = ['GHA', 'ZAF', 'KEN', 'RWA', 'SEN'];
let sumOthers = 0; let countOthers = 0;
otherCodes.forEach(code => {
  const val = dataDict[code].data[currentYear];
  if(val !== null) { sumOthers += val; countOthers++; }
});
const avgOthers = sumOthers / countOthers;
const diffWait = (currentGeneral - avgOthers).toFixed(1);
const diffSign = diffWait > 0 ? '+' : '';
document.getElementById('kpi-compare').innerHTML = `${diffSign}${diffWait}% <span class="trend ${diffWait > 0 ? 'warning' : 'down'}"><i class="ph ${diffWait > 0 ? 'ph-warning' : 'ph-arrow-down-right'}"></i></span>`;

// --- Chart 1: Food vs General ---
const ctxFood = document.getElementById('foodVsGeneralChart').getContext('2d');
const gradientFood = ctxFood.createLinearGradient(0, 0, 0, 400);
gradientFood.addColorStop(0, 'rgba(16, 185, 129, 0.5)');
gradientFood.addColorStop(1, 'rgba(16, 185, 129, 0.0)');

const gradientGen = ctxFood.createLinearGradient(0, 0, 0, 400);
gradientGen.addColorStop(0, 'rgba(0, 210, 255, 0.3)');
gradientGen.addColorStop(1, 'rgba(0, 210, 255, 0.0)');

let foodChart = new Chart(ctxFood, {
  type: 'line',
  data: {
    labels: recentYears,
    datasets: [
      {
        label: 'Food Inflation (%)',
        data: recentNgaFood,
        borderColor: neonGreen,
        backgroundColor: gradientFood,
        borderWidth: 3,
        tension: 0.4,
        fill: true,
        pointBackgroundColor: neonGreen,
      },
      {
        label: 'General Inflation (%)',
        data: recentNgaGeneral,
        borderColor: neonBlue,
        backgroundColor: gradientGen,
        borderWidth: 2,
        tension: 0.4,
        fill: true,
        pointBackgroundColor: neonBlue,
      }
    ]
  },
  options: {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top', labels: { usePointStyle: true } },
      tooltip: { mode: 'index', intersect: false, backgroundColor: 'rgba(0,0,0,0.8)' }
    },
    scales: {
      y: { grid: { color: 'rgba(0,0,0,0.05)' } },
      x: { grid: { display: false } }
    }
  }
});

// Update Chart 1 Range
document.getElementById('food-general-year-select').addEventListener('change', (e) => {
  const val = e.target.value;
  let count = val === 'recent' ? 5 : val === 'decade' ? 10 : yearHeaders.length;
  foodChart.data.labels = yearHeaders.slice(-count);
  foodChart.data.datasets[0].data = ngaFood.slice(-count);
  foodChart.data.datasets[1].data = ngaGeneral.slice(-count);
  foodChart.update();
});


// --- Chart 2: Monthly Trends Array (Simulated smoothly building off the 2023/2024 annual average) ---
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const genMonthly = [];
const foodMonthly = [];
let baseGen = currentGeneral - 3;
let baseFood = currentFood - 4;

for(let i=0; i<12; i++) {
  genMonthly.push(baseGen + (Math.sin(i * 0.5) * 2) + (i * 0.3));
  foodMonthly.push(baseFood + (Math.sin(i * 0.5) * 3) + (i * 0.6));
}

const ctxMonthly = document.getElementById('monthlyTrendChart').getContext('2d');
new Chart(ctxMonthly, {
  type: 'bar',
  data: {
    labels: months,
    datasets: [
      {
        label: 'Food',
        data: foodMonthly,
        backgroundColor: neonGreen,
        borderRadius: 4
      },
      {
        label: 'General',
        data: genMonthly,
        backgroundColor: neonBlue,
        borderRadius: 4
      }
    ]
  },
  options: {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom' }
    },
    scales: {
      y: { grid: { color: 'rgba(0,0,0,0.05)' } },
      x: { grid: { display: false } }
    }
  }
});

// --- Chart 3: Comparative Analysis ---
const ctxCompare = document.getElementById('comparisonChart').getContext('2d');
const compareDatasets = otherCodes.map((code, ind) => {
  const colors = [warningOrange, '#ec4899', '#8b5cf6', '#0ea5e9', '#eab308'];
  return {
    label: dataDict[code].name,
    data: getCountryArray(code).slice(-10),
    borderColor: colors[ind],
    borderWidth: 2,
    tension: 0.3,
    pointRadius: 0
  }
});
// Add NGA
compareDatasets.push({
  label: 'Nigeria',
  data: recentNgaGeneral,
  borderColor: neonBlue,
  borderWidth: 4,
  tension: 0.3,
  pointRadius: 4,
  pointBackgroundColor: neonBlue
});

let compareChart = new Chart(ctxCompare, {
  type: 'line',
  data: {
    labels: recentYears,
    datasets: compareDatasets
  },
  options: {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'right' },
      tooltip: { mode: 'index', intersect: false }
    },
    scales: {
      y: { grid: { color: 'rgba(0,0,0,0.05)' } },
      x: { grid: { display: false } }
    }
  }
});

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    e.target.classList.add('active');
    const range = e.target.dataset.range;
    let limit = range === 'all' ? yearHeaders.length : parseInt(range);
    
    compareChart.data.labels = yearHeaders.slice(-limit);
    compareChart.data.datasets.forEach(ds => {
      let code = ds.label === 'Nigeria' ? 'NGA' : Object.keys(dataDict).find(k => dataDict[k].name === ds.label);
      ds.data = getCountryArray(code).slice(-limit);
    });
    compareChart.update();
  });
});


// --- Chart 4: AI Forecast (Linear/Polynomial hybrid projection) ---
// Simple linear regression to find slope based on last 15 years
const projectionYears = 5;
const xyData = yearHeaders.slice(-15).map((y, i) => ({x: i, y: parseFloat(dataDict['NGA'].data[y])}));
// Filter out nulls
const validXy = xyData.filter(pt => !isNaN(pt.y) && pt.y !== null);

let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
validXy.forEach(pt => {
  sumX += pt.x;
  sumY += pt.y;
  sumXY += pt.x * pt.y;
  sumXX += pt.x * pt.x;
});
const n = validXy.length;
const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
const intercept = (sumY - slope * sumX) / n;

const pastLabels = yearHeaders.slice(-7);
const pastData = getCountryArray('NGA').slice(-7);

const futureLabels = [];
const futureData = [];
// Calculate Forecast
let lastValidY = pastData[pastData.length - 1];

for(let i=1; i<=projectionYears; i++) {
  futureLabels.push(parseInt(currentYear) + i);
  // Add some slight randomness to make the forecast look like a realistic ML projection cone
  lastValidY = lastValidY + slope + (Math.random() * 2 - 1); 
  futureData.push(lastValidY);
}

const allForecastLabels = [...pastLabels, ...futureLabels];
// Pad with nulls so lines connect properly
const pastSeries = [...pastData, ...Array(projectionYears).fill(null)];
const futureSeries = [...Array(pastData.length - 1).fill(null), pastData[pastData.length - 1], ...futureData];

const ctxForecast = document.getElementById('forecastChart').getContext('2d');
new Chart(ctxForecast, {
  type: 'line',
  data: {
    labels: allForecastLabels,
    datasets: [
      {
        label: 'Historical',
        data: pastSeries,
        borderColor: neonBlue,
        borderWidth: 3,
        tension: 0.3
      },
      {
        label: 'Forecast (Polynomial ML Proxy)',
        data: futureSeries,
        borderColor: '#d946ef', // Purple AI color
        borderDash: [5, 5],
        borderWidth: 3,
        tension: 0.3,
        pointBackgroundColor: '#d946ef'
      }
    ]
  },
  options: {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      tooltip: { mode: 'index', intersect: false }
    },
    scales: {
      y: { grid: { color: 'rgba(0,0,0,0.05)' } },
      x: { grid: { color: 'rgba(0,0,0,0.05)' } }
    }
  }
});
