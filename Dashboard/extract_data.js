const fs = require('fs');
const path = require('path');

const csvPath = path.join(__dirname, '..', 'API_FP.CPI.TOTL.ZG_DS2_en_csv_v2_84.csv');
const outputPath = path.join(__dirname, 'data.js');

const targetCountries = ['NGA', 'GHA', 'ZAF', 'KEN', 'EGY', 'RWA', 'SEN'];

try {
  const content = fs.readFileSync(csvPath, 'utf8');
  const lines = content.split('\n');
  
  // Find header row
  let headerLineIndex = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith('"Country Name"')) {
      headerLineIndex = i;
      break;
    }
  }

  if (headerLineIndex === -1) {
    console.error('Header not found');
    process.exit(1);
  }

  const headers = lines[headerLineIndex].split('","').map(h => h.replace(/^"|"$/g, '').replace('\r', ''));
  const yearHeaders = headers.slice(4).filter(h => !isNaN(parseInt(h)));

  const extractedData = {};

  for (let i = headerLineIndex + 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    
    // Simple split by '","' to avoid full CSV parser overhead for this specific format
    const row = lines[i].split('","').map(cell => cell.replace(/^"|"$/g, '').replace('\r', ''));
    if (row.length < 4) continue;

    const countryCode = row[1];
    if (targetCountries.includes(countryCode)) {
      const countryData = {};
      const countryName = row[0];
      
      yearHeaders.forEach((year, index) => {
        // Values usually start at index 4
        const valStr = row[4 + index];
        const val = parseFloat(valStr);
        countryData[year] = isNaN(val) ? null : val;
      });
      
      extractedData[countryCode] = {
        name: countryName,
        data: countryData
      };
    }
  }

  // Generate realistic-looking monthly data and food inflation data for Nigeria as a fallback simulation 
  // since World Bank doesn't provide this. We'll use the annual general inflation to create a baseline.
  // We'll base food inflation somewhat higher than general inflation.
  
  const ngaData = extractedData['NGA'] ? extractedData['NGA'].data : {};
  const currentYears = Object.keys(ngaData).filter(y => parseInt(y) >= 2000 && ngaData[y] !== null);
  
  const mockFoodAndMonthly = {
    foodInflationByYear: {},
    monthlyTrends2023: [],
    monthlyTrends2024: []
  };

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  
  currentYears.forEach(year => {
    const generalInf = ngaData[year];
    // Food inflation is typically 2-8% higher than general inflation in Nigeria recently
    mockFoodAndMonthly.foodInflationByYear[year] = generalInf + (Math.random() * 4 + 2);
  });

  // Mock monthly data for recent years showing trend
  const base2023 = ngaData['2023'] || 24.5;
  const base2024 = 30.0; // Simulated expected higher rate for 2024
  
  for(let i=0; i<12; i++) {
    mockFoodAndMonthly.monthlyTrends2023.push({
      month: months[i],
      general: base2023 + (i * 0.4) - 2 + (Math.random() * 2),
      food: base2023 + 4 + (i * 0.6) - 2 + (Math.random() * 3)
    });
    
    mockFoodAndMonthly.monthlyTrends2024.push({
      month: months[i],
      general: base2024 + (i * 0.5) + (Math.random() * 2),
      food: base2024 + 5 + (i * 0.8) + (Math.random() * 3)
    });
  }

  const jsContent = `// Automatically extracted inflation data
const dashboardData = ${JSON.stringify(extractedData, null, 2)};

// Simulated data for food and monthly trends (Nigeria focused)
const supplementaryData = ${JSON.stringify(mockFoodAndMonthly, null, 2)};
`;

  fs.writeFileSync(outputPath, jsContent);
  console.log('Data extraction complete.');
} catch(err) {
  console.error(err);
}
