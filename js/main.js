// js/main.js
// Application entry point and configuration

// Calculator input configurations
// IMPORTANT: Keys MUST match function names in Calculators (js/calculators.js)
const CalculatorConfigs = {
  simple: [
    { id: 'p', label: 'Principal', type: 'number' },
    { id: 'r', label: 'Rate %', type: 'number' },
    { id: 't', label: 'Years', type: 'number' }
  ],

  compound: [
    { id: 'p', label: 'Principal', type: 'number' },
    { id: 'r', label: 'Rate %', type: 'number' },
    { id: 't', label: 'Years', type: 'number' }
  ],

  future: [
    { id: 'pv', label: 'Present Value', type: 'number' },
    { id: 'r', label: 'Rate %', type: 'number' },
    { id: 'n', label: 'Years', type: 'number' }
  ],

  present: [
    { id: 'fv', label: 'Future Value', type: 'number' },
    { id: 'r', label: 'Rate %', type: 'number' },
    { id: 'n', label: 'Years', type: 'number' }
  ],

  // FIX: Changed key from 'cagr' to match calculator function name exactly
  cagr: [
    { id: 'beginning', label: 'Beginning Value', type: 'number' },
    { id: 'ending', label: 'Ending Value', type: 'number' },
    { id: 'years', label: 'Years', type: 'number' }
  ],

  elasticity: [
    { id: 'qtyChange', label: '% Change in Quantity', type: 'number' },
    { id: 'priceChange', label: '% Change in Price', type: 'number' }
  ],

  // FIX: Changed key from 'breakeven' to match calculator function name
  breakeven: [
    { id: 'fixedCosts', label: 'Fixed Costs', type: 'number' },
    { id: 'price', label: 'Price per Unit', type: 'number' },
    { id: 'variableCost', label: 'Variable Cost per Unit', type: 'number' }
  ],

  // FIX: Changed key from 'gdpgrowth' to match calculator function name
  gdpgrowth: [
    { id: 'current', label: 'Current GDP', type: 'number' },
    { id: 'previous', label: 'Previous GDP', type: 'number' }
  ],

  // FIX: Changed key from 'inflationadjusted' to match calculator function name
  inflationadjusted: [
    { id: 'nominal', label: 'Nominal Value', type: 'number' },
    { id: 'inflation', label: 'Inflation Rate %', type: 'number' },
    { id: 'years', label: 'Years', type: 'number' }
  ],

  currency: null, // Special handling
  standard: null  // Special handling
};

/**
 * Initialize the application
 */
function initializeApp() {
  try {
    // FIX: Initialize DOM elements AFTER DOM is ready
    UI.initElements();

    // Initialize event managers
    EventManager.init();

    // Load and display initial data
    const history = Storage.getHistory();
    const favorites = Storage.getFavorites();

    UI.renderHistory(history);
    UI.renderFavorites(favorites);
    UI.updateDashboard(history);
    UI.updateChart(history);
    UI.changeBackground();

    console.log('✅ EconCalc initialized successfully');
    console.log(`📊 Loaded ${history.length} history items and ${favorites.length} favorites`);
  } catch (error) {
    console.error('❌ Failed to initialize app:', error);
  }
}

// Initialize app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeApp);
} else {
  initializeApp();
}
