/**
 * Market Indicators Module
 * Contains indicator definitions, thresholds, and risk calculations
 */

const MarketIndicators = {
    // Indicator definitions with thresholds and explanations
    definitions: {
        vix: {
            name: 'VIX (Fear Index)',
            unit: '',
            description: 'Measures expected market volatility over the next 30 days',
            thresholds: {
                low: { max: 15, label: 'Low', description: 'Markets are calm and complacent' },
                moderate: { max: 20, label: 'Moderate', description: 'Normal market conditions' },
                high: { max: 30, label: 'High', description: 'Elevated fear in markets' },
                extreme: { max: Infinity, label: 'Extreme', description: 'Panic levels - often seen during crashes' }
            },
            historicalContext: 'VIX above 30 has preceded or accompanied every major market correction since 1990.',
            weight: 0.2
        },
        cape: {
            name: 'Shiller CAPE Ratio',
            unit: 'x',
            description: 'Price-to-earnings ratio adjusted for 10 years of inflation-adjusted earnings',
            thresholds: {
                low: { max: 20, label: 'Low', description: 'Markets appear fairly valued' },
                moderate: { max: 28, label: 'Moderate', description: 'Slightly elevated valuations' },
                high: { max: 35, label: 'High', description: 'Historically expensive market' },
                extreme: { max: Infinity, label: 'Extreme', description: 'Extreme overvaluation - rare territory' }
            },
            historicalContext: 'CAPE above 30 has only occurred before the 1929, 2000, and 2021 peaks.',
            weight: 0.2
        },
        yieldCurve: {
            name: 'Yield Curve (10Y-2Y)',
            unit: 'bps',
            description: 'Spread between 10-year and 2-year Treasury yields',
            thresholds: {
                extreme: { max: -50, label: 'Extreme', description: 'Deeply inverted - recession signal' },
                high: { max: 0, label: 'High', description: 'Inverted curve - warning sign' },
                moderate: { max: 50, label: 'Moderate', description: 'Flat curve - uncertainty' },
                low: { max: Infinity, label: 'Low', description: 'Normal upward slope' }
            },
            historicalContext: 'An inverted yield curve has preceded every US recession since 1970 with a 6-18 month lead time.',
            weight: 0.15,
            invertedMax: true // Lower values = higher risk, uses max thresholds
        },
        sp500MA: {
            name: 'S&P 500 vs 200-Day MA',
            unit: '%',
            description: 'How far the S&P 500 is above or below its 200-day moving average',
            thresholds: {
                low: { min: 5, label: 'Low', description: 'Healthy uptrend' },
                moderate: { min: 0, label: 'Moderate', description: 'Near trend line' },
                high: { min: -5, label: 'High', description: 'Below trend - weakness' },
                extreme: { min: -Infinity, label: 'Extreme', description: 'Deep below trend - bear market signal' }
            },
            historicalContext: 'Drops of 5%+ below the 200-day MA often mark the start of corrections or bear markets.',
            weight: 0.15,
            inverted: true
        },
        putCallRatio: {
            name: 'Put/Call Ratio',
            unit: '',
            description: 'Ratio of put options to call options - measures investor hedging behavior',
            thresholds: {
                extreme: { max: 0.55, label: 'Extreme', description: 'Extreme complacency - no one is hedging' },
                high: { max: 0.70, label: 'High', description: 'Low hedging - overly bullish sentiment' },
                moderate: { max: 0.85, label: 'Moderate', description: 'Slightly bullish sentiment' },
                low: { max: Infinity, label: 'Low', description: 'Balanced to fearful - healthy hedging' }
            },
            historicalContext: 'Extremely low put/call ratios (below 0.6) often precede market tops due to complacency.',
            weight: 0.1,
            invertedMax: true // Uses max thresholds but lower = higher risk
        },
        marketBreadth: {
            name: 'Market Breadth',
            unit: '%',
            description: 'Percentage of S&P 500 stocks above their 200-day moving average',
            thresholds: {
                low: { min: 70, label: 'Low', description: 'Broad participation - healthy market' },
                moderate: { min: 50, label: 'Moderate', description: 'Average participation' },
                high: { min: 30, label: 'High', description: 'Narrow leadership - fragile rally' },
                extreme: { min: -Infinity, label: 'Extreme', description: 'Very few stocks leading - dangerous' }
            },
            historicalContext: 'Rallies with breadth below 40% often fail. Major tops typically show narrowing breadth.',
            weight: 0.1,
            inverted: true
        },
        btcDrawdown: {
            name: 'Bitcoin Drawdown',
            unit: '%',
            description: 'Bitcoin\'s decline from its all-time high - a gauge of risk appetite',
            thresholds: {
                low: { max: 10, label: 'Low', description: 'Near highs - risk appetite strong' },
                moderate: { max: 25, label: 'Moderate', description: 'Normal correction territory' },
                high: { max: 50, label: 'High', description: 'Significant decline - risk-off sentiment' },
                extreme: { max: Infinity, label: 'Extreme', description: 'Crypto winter - broad risk aversion' }
            },
            historicalContext: 'Bitcoin drawdowns above 50% have coincided with broader risk-off periods in 2018, 2020, and 2022.',
            weight: 0.1
        }
    },

    /**
     * Get risk level for a specific indicator value
     */
    getRiskLevel(indicator, value) {
        const def = this.definitions[indicator];
        if (!def) return { level: 'moderate', label: 'Unknown', description: '' };

        const thresholds = def.thresholds;

        // Handle invertedMax indicators (lower value = higher risk, using max thresholds)
        // Used for: yieldCurve, putCallRatio
        if (def.invertedMax) {
            if (value <= thresholds.extreme.max) return { level: 'extreme', ...thresholds.extreme };
            if (value <= thresholds.high.max) return { level: 'high', ...thresholds.high };
            if (value <= thresholds.moderate.max) return { level: 'moderate', ...thresholds.moderate };
            return { level: 'low', ...thresholds.low };
        }

        // Handle inverted indicators (lower value = higher risk, using min thresholds)
        // Used for: sp500MA, marketBreadth
        if (def.inverted) {
            if (value >= thresholds.low.min) return { level: 'low', ...thresholds.low };
            if (value >= thresholds.moderate.min) return { level: 'moderate', ...thresholds.moderate };
            if (value >= thresholds.high.min) return { level: 'high', ...thresholds.high };
            return { level: 'extreme', ...thresholds.extreme };
        }

        // Standard indicators (higher value = higher risk)
        if (value <= thresholds.low.max) return { level: 'low', ...thresholds.low };
        if (value <= thresholds.moderate.max) return { level: 'moderate', ...thresholds.moderate };
        if (value <= thresholds.high.max) return { level: 'high', ...thresholds.high };
        return { level: 'extreme', ...thresholds.extreme };
    },

    /**
     * Calculate weighted risk score (0-100)
     */
    calculateOverallRisk(indicatorValues) {
        let totalWeight = 0;
        let weightedSum = 0;

        for (const [indicator, value] of Object.entries(indicatorValues)) {
            const def = this.definitions[indicator];
            if (!def) continue;

            const riskLevel = this.getRiskLevel(indicator, value);
            const riskScore = this.levelToScore(riskLevel.level);

            weightedSum += riskScore * def.weight;
            totalWeight += def.weight;
        }

        if (totalWeight === 0) return 50;
        return Math.round((weightedSum / totalWeight) * 100);
    },

    /**
     * Convert risk level to numeric score (0-1)
     */
    levelToScore(level) {
        const scores = {
            low: 0.2,
            moderate: 0.45,
            high: 0.7,
            extreme: 0.95
        };
        return scores[level] || 0.5;
    },

    /**
     * Get overall risk label from score
     */
    getOverallRiskLabel(score) {
        if (score <= 25) return { label: 'Low Risk', level: 'low' };
        if (score <= 45) return { label: 'Moderate', level: 'moderate' };
        if (score <= 65) return { label: 'Elevated', level: 'moderate' };
        if (score <= 80) return { label: 'High', level: 'high' };
        return { label: 'Extreme', level: 'extreme' };
    },

    /**
     * Get risk description based on score
     */
    getRiskDescription(score) {
        if (score <= 25) {
            return 'Market indicators suggest low near-term crash risk. Conditions appear relatively stable, though markets can always surprise.';
        }
        if (score <= 45) {
            return 'Market conditions are within normal ranges. Some indicators warrant monitoring, but no immediate red flags.';
        }
        if (score <= 65) {
            return 'Several indicators are showing elevated readings. Historical patterns suggest increased caution may be warranted.';
        }
        if (score <= 80) {
            return 'Multiple warning signals are flashing. Conditions share similarities with pre-correction environments of the past.';
        }
        return 'Indicators are at extreme levels. Historically, such readings have often preceded significant market declines.';
    },

    /**
     * Get guidance based on risk level
     */
    getGuidance(score) {
        if (score <= 25) {
            return 'During low-risk periods, investors often maintain their planned allocations. This is typically a time of normal market operation, though staying informed about changing conditions remains valuable.';
        }
        if (score <= 45) {
            return 'Moderate conditions suggest continuing to follow your investment plan while staying aware of market developments. Consider whether your portfolio aligns with your risk tolerance.';
        }
        if (score <= 65) {
            return 'When risk is elevated, many investors review their portfolio allocations. Some consider whether they have adequate cash reserves or if they\'re comfortable with their current equity exposure.';
        }
        if (score <= 80) {
            return 'High-risk readings prompt some investors to review their defensive positioning. This might include checking stop-losses, considering hedging strategies, or ensuring sufficient cash reserves for opportunities.';
        }
        return 'During extreme risk periods, preservation of capital often becomes a focus. Many investors increase cash positions, review their hedges, and prepare for potential buying opportunities if prices decline.';
    }
};

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MarketIndicators;
}
