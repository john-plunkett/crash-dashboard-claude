/**
 * Market Crash Risk Dashboard - Main Application
 */

// Fallback mock data (used if APIs fail)
const fallbackData = {
    vix: 20,
    cape: 33,
    yieldCurve: 0,
    sp500MA: 0,
    putCallRatio: 0.75,
    marketBreadth: 55,
    btcDrawdown: 25
};

// Track data sources for display
let dataSources = {};

// Historical crash data for context
const historicalCrashes = [
    {
        year: '2022',
        name: 'Fed Tightening Bear Market',
        decline: '-25%',
        context: 'CAPE was at 38, yield curve inverted, VIX spiked to 36. Aggressive Fed rate hikes triggered broad selloff.',
        similarity: 'high'
    },
    {
        year: '2020',
        name: 'COVID-19 Crash',
        decline: '-34%',
        context: 'VIX hit 82, breadth collapsed to 2%, fastest crash in history. Recovery was equally rapid.',
        similarity: 'low'
    },
    {
        year: '2008',
        name: 'Global Financial Crisis',
        decline: '-57%',
        context: 'Yield curve had inverted 18 months prior. Credit markets froze. VIX peaked at 80.',
        similarity: 'moderate'
    },
    {
        year: '2000',
        name: 'Dot-Com Bubble Burst',
        decline: '-49%',
        context: 'CAPE reached 44, extreme narrow breadth (tech only), put/call ratio at historic lows.',
        similarity: 'moderate'
    }
];

/**
 * Initialize the dashboard
 */
function initDashboard() {
    // Initialize gauge
    GaugeChart.initGauge();

    // Load and display data
    loadMarketData();

    // Update timestamp
    updateTimestamp();
}

/**
 * Load market data (mock for now, structured for API integration)
 */
async function loadMarketData() {
    try {
        // In production, this would fetch from APIs
        // For now, use mock data
        const data = await fetchMarketData();

        // Calculate overall risk score
        const riskScore = MarketIndicators.calculateOverallRisk(data);
        const riskInfo = MarketIndicators.getOverallRiskLabel(riskScore);

        // Update main gauge
        updateRiskGauge(riskScore, riskInfo);

        // Update indicator cards
        updateIndicatorCards(data);

        // Update historical context
        updateHistoricalContext(riskScore);

        // Update guidance
        updateGuidance(riskScore);

    } catch (error) {
        console.error('Error loading market data:', error);
        showError('Unable to load market data. Please try again later.');
    }
}

/**
 * Fetch market data from live APIs
 */
async function fetchMarketData() {
    try {
        const results = await MarketDataAPI.fetchAllLiveData();

        // Combine live and estimated data
        const data = {};
        dataSources = {};

        // Process live data
        for (const [key, info] of Object.entries(results.live)) {
            data[key] = info.value;
            dataSources[key] = { source: info.source, date: info.date, live: true };
        }

        // Process estimated data
        for (const [key, info] of Object.entries(results.estimated)) {
            data[key] = info.value;
            dataSources[key] = { source: info.source, note: info.note, live: false };
        }

        // Log data sources for debugging
        console.log('Data sources:', dataSources);
        if (results.errors.length > 0) {
            console.warn('Failed to fetch:', results.errors);
        }

        return data;
    } catch (error) {
        console.error('Error fetching market data:', error);
        // Return fallback data
        return fallbackData;
    }
}

/**
 * Update the main risk gauge
 */
function updateRiskGauge(score, riskInfo) {
    const riskGauge = document.querySelector('.risk-gauge');
    const scoreElement = document.getElementById('riskScore');
    const labelElement = document.getElementById('riskLabel');
    const descriptionElement = document.getElementById('riskDescription');

    // Remove previous risk classes
    riskGauge.classList.remove('risk-low', 'risk-moderate', 'risk-high', 'risk-extreme');
    scoreElement.classList.remove('risk-low', 'risk-moderate', 'risk-high', 'risk-extreme');
    labelElement.classList.remove('risk-low', 'risk-moderate', 'risk-high', 'risk-extreme');

    // Determine the CSS class based on score
    let riskClass;
    if (score <= 25) riskClass = 'risk-low';
    else if (score <= 50) riskClass = 'risk-moderate';
    else if (score <= 75) riskClass = 'risk-high';
    else riskClass = 'risk-extreme';

    // Add new risk class
    riskGauge.classList.add(riskClass);
    scoreElement.classList.add(riskClass);
    labelElement.classList.add(riskClass);

    // Animate the gauge
    GaugeChart.updateGauge(score);

    // Animate the number
    GaugeChart.animateNumber(scoreElement, score);

    // Update label and description
    labelElement.textContent = riskInfo.label;
    descriptionElement.textContent = MarketIndicators.getRiskDescription(score);
}

/**
 * Update indicator cards
 */
function updateIndicatorCards(data) {
    const grid = document.getElementById('indicatorsGrid');
    grid.innerHTML = '';

    for (const [key, value] of Object.entries(data)) {
        const definition = MarketIndicators.definitions[key];
        if (!definition) continue;

        const riskLevel = MarketIndicators.getRiskLevel(key, value);
        const card = createIndicatorCard(key, value, definition, riskLevel);
        grid.appendChild(card);
    }
}

/**
 * Create an indicator card element
 */
function createIndicatorCard(key, value, definition, riskLevel) {
    const card = document.createElement('div');
    card.className = `indicator-card status-${riskLevel.level}`;

    // Format value for display
    let displayValue = value;
    if (key === 'yieldCurve') {
        displayValue = value > 0 ? `+${Math.round(value)}` : Math.round(value);
    } else if (key === 'sp500MA') {
        displayValue = value > 0 ? `+${value.toFixed(1)}` : value.toFixed(1);
    } else if (key === 'putCallRatio') {
        displayValue = value.toFixed(2);
    } else if (key === 'btcDrawdown') {
        displayValue = `-${value}`;
    } else if (typeof value === 'number' && !Number.isInteger(value)) {
        displayValue = value.toFixed(1);
    }

    // Get data source info
    const sourceInfo = dataSources[key] || { source: 'Unknown', live: false };
    const sourceClass = sourceInfo.live ? 'source-live' : 'source-estimated';
    const sourceLabel = sourceInfo.live ? '● LIVE' : '○ EST';

    card.innerHTML = `
        <div class="indicator-header">
            <span class="indicator-name">${definition.name}</span>
            <span class="indicator-status status-${riskLevel.level}">${riskLevel.label}</span>
        </div>
        <div class="indicator-value">
            ${displayValue}<span class="unit">${definition.unit}</span>
        </div>
        <div class="indicator-source ${sourceClass}">
            <span class="source-badge">${sourceLabel}</span>
            <span class="source-name">${sourceInfo.source}</span>
        </div>
        <p class="indicator-explanation">
            ${riskLevel.description}. ${definition.description}.
        </p>
        <p class="indicator-context">
            <strong>Historical note:</strong> ${definition.historicalContext}
        </p>
    `;

    return card;
}

/**
 * Update historical context section
 */
function updateHistoricalContext(riskScore) {
    const container = document.getElementById('historyContent');

    // Filter crashes by similarity to current conditions
    const relevantCrashes = historicalCrashes.filter(crash => {
        if (riskScore >= 65) return true; // Show all when risk is high
        if (riskScore >= 45) return crash.similarity !== 'low';
        return crash.similarity === 'low' || crash.similarity === 'moderate';
    }).slice(0, 3);

    container.innerHTML = relevantCrashes.map(crash => `
        <div class="history-item">
            <div class="history-year">${crash.year}</div>
            <div class="history-details">
                <h4>${crash.name} <span class="history-decline">${crash.decline}</span></h4>
                <p>${crash.context}</p>
            </div>
        </div>
    `).join('');
}

/**
 * Update guidance section
 */
function updateGuidance(riskScore) {
    const guidanceText = document.getElementById('guidanceText');
    guidanceText.textContent = MarketIndicators.getGuidance(riskScore);
}

/**
 * Update timestamp
 */
function updateTimestamp() {
    const element = document.getElementById('lastUpdated');
    const now = new Date();
    element.textContent = now.toLocaleDateString('en-US', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

/**
 * Show error message
 */
function showError(message) {
    const riskScore = document.getElementById('riskScore');
    const riskLabel = document.getElementById('riskLabel');
    const riskDescription = document.getElementById('riskDescription');

    riskScore.textContent = '--';
    riskLabel.textContent = 'Error';
    riskDescription.textContent = message;
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', initDashboard);
