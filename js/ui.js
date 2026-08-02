// js/ui.js
// DOM manipulation and UI rendering
// FIX: DOM elements are initialized AFTER document is ready, not at module load time

const UI = {
  // Initialize as empty - will be populated in initElements()
  elements: {},

  /**
   * Initialize DOM element cache - MUST be called after DOM is ready
   * This replaces the old pattern of caching at module load time
   */
  initElements() {
    this.elements = {
      formulaSelect: document.getElementById('formula-select'),
      inputs: document.getElementById('inputs'),
      result: document.getElementById('result'),
      calculateBtn: document.getElementById('calculate-btn'),
      historyList: document.getElementById('history-list'),
      historySearch: document.getElementById('history-search'),
      favoritesList: document.getElementById('favorites-list'),
      favoriteBtn: document.getElementById('favorite-btn'),
      exportBtn: document.getElementById('export-btn'),
      themeBtn: document.getElementById('theme-btn'),
      totalCalcs: document.getElementById('total-calcs'),
      topFormula: document.getElementById('top-formula'),
      largestResult: document.getElementById('largest-result'),
      averageResult: document.getElementById('average-result'),
      formulaChart: document.getElementById('formula-chart'),
      commentBox: document.getElementById('comment')
    };

    // Validate all elements are found (for debugging)
    for (const [key, element] of Object.entries(this.elements)) {
      if (!element) {
        console.error(`❌ DOM element not found: ${key}`);
      }
    }
  },

  /**
   * Render calculator input fields
   * FIX: Added special handling for currency and standard calculators
   * @param {string} calculatorId - ID of the calculator
   * @param {Array} inputConfig - Input field configuration
   */
  renderCalculatorInputs(calculatorId, inputConfig) {
    this.elements.inputs.innerHTML = '';

    // FIX: Handle currency converter with special UI
    if (calculatorId === 'currency') {
      this.elements.inputs.innerHTML = `
        <input
          id="amount"
          type="number"
          placeholder="Amount"
          style="width: 100%; margin-bottom: 10px;">

        <select id="from" style="width: 100%; margin-bottom: 10px;">
          <option>USD</option>
          <option>KES</option>
          <option>EUR</option>
          <option>GBP</option>
        </select>

        <button id="swap-btn" style="width: 100%; margin-bottom: 10px; padding: 10px; border: none; border-radius: 10px; cursor: pointer;">
          🔄 Swap
        </button>

        <select id="to" style="width: 100%; margin-bottom: 10px;">
          <option>KES</option>
          <option>USD</option>
          <option>EUR</option>
          <option>GBP</option>
        </select>
      `;
      // Re-attach swap button handler (FIX: was missing)
      const swapBtn = document.getElementById('swap-btn');
      if (swapBtn) {
        swapBtn.addEventListener('click', (e) => {
          e.preventDefault();
          const from = document.getElementById('from');
          const to = document.getElementById('to');
          const temp = from.value;
          from.value = to.value;
          to.value = temp;
        });
      }
      return;
    }

    // FIX: Handle standard calculator with button grid
    if (calculatorId === 'standard') {
      this.elements.inputs.innerHTML = `
        <div class="standard-calc">
          <input
            id="display"
            readonly
            style="width: 100%; margin-bottom: 15px; padding: 15px; font-size: 1.3rem; color: black; border: none; border-radius: 10px;">

          <div class="buttons" style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px;">
            <button data-calc="C" style="padding: 10px; border: none; border-radius: 10px; cursor: pointer; background: rgba(255, 255, 255, 0.25); color: white; font-size: 1.1rem;">C</button>
            <button data-calc="(" style="padding: 10px; border: none; border-radius: 10px; cursor: pointer; background: rgba(255, 255, 255, 0.25); color: white; font-size: 1.1rem;">(</button>
            <button data-calc=")" style="padding: 10px; border: none; border-radius: 10px; cursor: pointer; background: rgba(255, 255, 255, 0.25); color: white; font-size: 1.1rem;">)</button>
            <button data-calc="/" style="padding: 10px; border: none; border-radius: 10px; cursor: pointer; background: rgba(255, 255, 255, 0.25); color: white; font-size: 1.1rem;">/</button>

            <button data-calc="7" style="padding: 10px; border: none; border-radius: 10px; cursor: pointer; background: rgba(255, 255, 255, 0.25); color: white; font-size: 1.1rem;">7</button>
            <button data-calc="8" style="padding: 10px; border: none; border-radius: 10px; cursor: pointer; background: rgba(255, 255, 255, 0.25); color: white; font-size: 1.1rem;">8</button>
            <button data-calc="9" style="padding: 10px; border: none; border-radius: 10px; cursor: pointer; background: rgba(255, 255, 255, 0.25); color: white; font-size: 1.1rem;">9</button>
            <button data-calc="*" style="padding: 10px; border: none; border-radius: 10px; cursor: pointer; background: rgba(255, 255, 255, 0.25); color: white; font-size: 1.1rem;">*</button>

            <button data-calc="4" style="padding: 10px; border: none; border-radius: 10px; cursor: pointer; background: rgba(255, 255, 255, 0.25); color: white; font-size: 1.1rem;">4</button>
            <button data-calc="5" style="padding: 10px; border: none; border-radius: 10px; cursor: pointer; background: rgba(255, 255, 255, 0.25); color: white; font-size: 1.1rem;">5</button>
            <button data-calc="6" style="padding: 10px; border: none; border-radius: 10px; cursor: pointer; background: rgba(255, 255, 255, 0.25); color: white; font-size: 1.1rem;">6</button>
            <button data-calc="-" style="padding: 10px; border: none; border-radius: 10px; cursor: pointer; background: rgba(255, 255, 255, 0.25); color: white; font-size: 1.1rem;">-</button>

            <button data-calc="1" style="padding: 10px; border: none; border-radius: 10px; cursor: pointer; background: rgba(255, 255, 255, 0.25); color: white; font-size: 1.1rem;">1</button>
            <button data-calc="2" style="padding: 10px; border: none; border-radius: 10px; cursor: pointer; background: rgba(255, 255, 255, 0.25); color: white; font-size: 1.1rem;">2</button>
            <button data-calc="3" style="padding: 10px; border: none; border-radius: 10px; cursor: pointer; background: rgba(255, 255, 255, 0.25); color: white; font-size: 1.1rem;">3</button>
            <button data-calc="+" style="padding: 10px; border: none; border-radius: 10px; cursor: pointer; background: rgba(255, 255, 255, 0.25); color: white; font-size: 1.1rem;">+</button>

            <button data-calc="0" style="padding: 10px; border: none; border-radius: 10px; cursor: pointer; background: rgba(255, 255, 255, 0.25); color: white; font-size: 1.1rem; grid-column: span 2;">0</button>
            <button data-calc="." style="padding: 10px; border: none; border-radius: 10px; cursor: pointer; background: rgba(255, 255, 255, 0.25); color: white; font-size: 1.1rem;">.</button>
            <button data-calc="=" style="padding: 10px; border: none; border-radius: 10px; cursor: pointer; background: rgba(255, 255, 255, 0.25); color: white; font-size: 1.1rem;">=</button>
          </div>
        </div>
      `;
      // Re-attach calculator button handlers
      this.setupStandardCalculatorHandlers();
      return;
    }

    // Standard input rendering for other calculators
    if (!inputConfig || inputConfig.length === 0) {
      return;
    }

    inputConfig.forEach(field => {
      const input = document.createElement('input');
      input.id = field.id;
      input.type = field.type || 'number';
      input.placeholder = field.label;
      input.style.width = '100%';
      input.style.marginBottom = '10px';
      this.elements.inputs.appendChild(input);
    });
  },

  /**
   * Setup standard calculator button handlers
   * FIX: Was missing entirely in modular version
   */
  setupStandardCalculatorHandlers() {
    const display = document.getElementById('display');
    const buttons = document.querySelectorAll('[data-calc]');

    buttons.forEach(button => {
      button.addEventListener('click', (e) => {
        e.preventDefault();
        const value = button.dataset.calc;

        if (value === 'C') {
          display.value = '';
          return;
        }

        if (value === '=') {
          try {
            // Basic validation to prevent injection
            if (!/^[\d+\-*/.()%\s]*$/.test(display.value)) {
              display.value = 'Error';
              return;
            }
            display.value = eval(display.value);
          } catch {
            display.value = 'Error';
          }
          return;
        }

        if (value === '%') {
          display.value = Number(display.value) / 100;
          return;
        }

        display.value += value;
      });
    });
  },

  /**
   * Display calculation result
   * @param {number} value - Result value
   * @param {string} formula - Formula name
   */
  displayResult(value, formula) {
    const formatted = Number(value).toLocaleString();
    this.elements.result.textContent = formatted;
    this.elements.result.style.color = '';
  },

  /**
   * Display error message
   * @param {string} message - Error message
   */
  displayError(message) {
    this.elements.result.textContent = `Error: ${message}`;
    this.elements.result.style.color = '#ff6b6b';
    console.error(message);
  },

  /**
   * Get input values from form
   * @returns {Object} Object with input IDs as keys and values
   */
  getInputValues() {
    const inputs = this.elements.inputs.querySelectorAll('input, select');
    const values = {};
    inputs.forEach(input => {
      if (input.id && input.id !== 'display') { // Exclude read-only display
        values[input.id] = isNaN(input.value) ? input.value : Number(input.value);
      }
    });
    return values;
  },

  /**
   * Validate that all inputs are filled and valid
   * @param {Object} inputs - Input values
   * @returns {boolean} True if valid
   */
  validateInputs(inputs) {
    const values = Object.values(inputs);
    if (values.length === 0) {
      return false;
    }
    return values.every(v => v !== '' && v !== null && !isNaN(v));
  },

  /**
   * Render calculation history
   * FIX: Use original history index, not filtered index for delete buttons
   * @param {Array} history - History array
   * @param {string} searchTerm - Optional search filter
   */
  renderHistory(history, searchTerm = '') {
    this.elements.historyList.innerHTML = '';

    const filtered = history.filter(item =>
      item.formula.toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (filtered.length === 0) {
      const li = document.createElement('li');
      li.innerHTML = '<em>No calculations yet</em>';
      this.elements.historyList.appendChild(li);
      return;
    }

    // FIX: Find original index in full history array, not filtered array index
    filtered.forEach((item) => {
      const originalIndex = history.indexOf(item);
      const li = document.createElement('li');
      li.innerHTML = `
        <strong>${item.formula}</strong><br>
        ${Number(item.answer).toLocaleString()}<br>
        <small>${item.date}</small><br>
        <button class="delete-btn" data-index="${originalIndex}">🗑️ Delete</button>
      `;
      this.elements.historyList.appendChild(li);
    });
  },

  /**
   * Render favorites list
   * @param {Array} favorites - Favorites array
   */
  renderFavorites(favorites) {
    this.elements.favoritesList.innerHTML = '';

    if (favorites.length === 0) {
      const li = document.createElement('li');
      li.innerHTML = '<em>No favorites yet</em>';
      this.elements.favoritesList.appendChild(li);
      return;
    }

    favorites.forEach(formula => {
      const li = document.createElement('li');
      li.innerHTML = `
        <button class="favorite-item" data-formula="${formula}" style="background: none; border: none; color: white; cursor: pointer; text-align: left; padding: 5px; width: 100%;">
          ⭐ ${formula}
        </button>
      `;
      this.elements.favoritesList.appendChild(li);
    });
  },

  /**
   * Update dashboard statistics
   * @param {Array} history - History array
   */
  updateDashboard(history) {
    this.elements.totalCalcs.textContent = history.length;

    if (history.length === 0) {
      this.elements.topFormula.textContent = 'None';
      this.elements.largestResult.textContent = '0';
      this.elements.averageResult.textContent = '0';
      return;
    }

    // Calculate statistics
    const answers = history.map(h => Number(h.answer));
    const largest = Math.max(...answers);
    const average = answers.reduce((a, b) => a + b, 0) / answers.length;

    this.elements.largestResult.textContent = largest.toLocaleString();
    this.elements.averageResult.textContent = average.toFixed(2);

    // Find most used formula
    const counts = {};
    history.forEach(h => {
      counts[h.formula] = (counts[h.formula] || 0) + 1;
    });

    const topFormula = Object.keys(counts).reduce((a, b) =>
      counts[a] > counts[b] ? a : b
    );
    this.elements.topFormula.textContent = topFormula;
  },

  /**
   * Update chart with formula usage statistics
   * @param {Array} history - History array
   */
  updateChart(history) {
    const counts = {};
    history.forEach(item => {
      counts[item.formula] = (counts[item.formula] || 0) + 1;
    });

    const labels = Object.keys(counts);
    const data = Object.values(counts);

    // Destroy existing chart if it exists
    if (window.formulaChart) {
      window.formulaChart.destroy();
    }

    // Create new chart
    if (labels.length > 0 && this.elements.formulaChart) {
      const ctx = this.elements.formulaChart.getContext('2d');
      window.formulaChart = new Chart(ctx, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: 'Times Used',
              data,
              backgroundColor: 'rgba(255, 255, 255, 0.3)',
              borderColor: 'rgba(255, 255, 255, 0.8)',
              borderWidth: 2
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: true,
          scales: {
            y: {
              beginAtZero: true,
              ticks: {
                color: 'white'
              }
            },
            x: {
              ticks: {
                color: 'white'
              }
            }
          },
          plugins: {
            legend: {
              labels: {
                color: 'white'
              }
            }
          }
        }
      });
    }
  },

  /**
   * Toggle dark mode
   */
  toggleDarkMode() {
    document.body.classList.toggle('dark');
  },

  /**
   * Change random background image
   */
  changeBackground() {
    const backgrounds = [
      'images/bg1.jpg',
      'images/bg2.jpg',
      'images/bg3.jpg',
      'images/bg4.jpg'
    ];
    const random = Math.floor(Math.random() * backgrounds.length);
    document.body.style.backgroundImage = `url(${backgrounds[random]})`;
  }
};
