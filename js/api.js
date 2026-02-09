/**
 * API Module - Fetches real market data from various sources
 */

const MarketDataAPI = {
    // Backend API (proxies external APIs to avoid CORS)
    API_BASE: '/api',

    // FRED series IDs
    FRED_SERIES: {
        vix: 'VIXCLS',
        yieldCurve: 'T10Y2Y',
        sp500: 'SP500'
    },

    /**
     * Fetch data from FRED API (via backend proxy)
     */
    async fetchFRED(seriesId, limit = 1) {
        try {
            const response = await fetch(`${this.API_BASE}/fred/${seriesId}?limit=${limit}`);
            if (!response.ok) throw new Error(`FRED API error: ${response.status}`);

            const data = await response.json();
            return data.observations;
        } catch (error) {
            console.error(`Error fetching FRED ${seriesId}:`, error);
            return null;
        }
    },

    /**
     * Get VIX value
     */
    async getVIX() {
        const observations = await this.fetchFRED(this.FRED_SERIES.vix);
        if (observations && observations.length > 0) {
            const value = parseFloat(observations[0].value);
            if (!isNaN(value)) {
                return { value, date: observations[0].date, source: 'FRED' };
            }
        }
        return null;
    },

    /**
     * Get Yield Curve (10Y-2Y spread)
     */
    async getYieldCurve() {
        const observations = await this.fetchFRED(this.FRED_SERIES.yieldCurve);
        if (observations && observations.length > 0) {
            const value = parseFloat(observations[0].value);
            if (!isNaN(value)) {
                // FRED returns in percentage points, convert to basis points
                return { value: value * 100, date: observations[0].date, source: 'FRED' };
            }
        }
        return null;
    },

    /**
     * Get S&P 500 vs 200-day MA
     */
    async getSP500vsMA() {
        // Fetch last 250 trading days (approx 1 year) to calculate 200-day MA
        const observations = await this.fetchFRED(this.FRED_SERIES.sp500, 250);

        if (observations && observations.length >= 200) {
            // Filter out missing values and parse
            const values = observations
                .map(o => ({ value: parseFloat(o.value), date: o.date }))
                .filter(o => !isNaN(o.value));

            if (values.length >= 200) {
                const currentPrice = values[0].value;

                // Calculate 200-day simple moving average
                const ma200 = values.slice(0, 200).reduce((sum, v) => sum + v.value, 0) / 200;

                // Calculate percentage difference
                const percentDiff = ((currentPrice - ma200) / ma200) * 100;

                return {
                    value: Math.round(percentDiff * 10) / 10,
                    date: values[0].date,
                    source: 'FRED (calculated)',
                    details: {
                        currentPrice: Math.round(currentPrice * 100) / 100,
                        ma200: Math.round(ma200 * 100) / 100
                    }
                };
            }
        }
        return null;
    },

    /**
     * Get Bitcoin data from CoinGecko (via backend proxy)
     */
    async getBitcoinData() {
        try {
            const response = await fetch(`${this.API_BASE}/bitcoin`);
            if (!response.ok) throw new Error(`Bitcoin API error: ${response.status}`);

            const data = await response.json();
            if (!data.success) throw new Error(data.error);

            return {
                value: data.value,
                date: new Date().toISOString().split('T')[0],
                source: data.source,
                details: {
                    currentPrice: data.currentPrice,
                    ath: data.ath
                }
            };
        } catch (error) {
            console.error('Error fetching Bitcoin data:', error);
            return null;
        }
    },

    /**
     * Get scraped data from local backend
     */
    async getScrapedData() {
        try {
            const response = await fetch(`${this.API_BASE}/all`);
            if (!response.ok) throw new Error(`Scraper API error: ${response.status}`);
            return await response.json();
        } catch (error) {
            console.error('Error fetching from scraper:', error);
            return null;
        }
    },

    /**
     * Fetch all available live data
     */
    async fetchAllLiveData() {
        console.log('Fetching live market data...');

        // Fetch all data in parallel (including scraped data)
        const [vix, yieldCurve, sp500MA, bitcoin, scraped] = await Promise.all([
            this.getVIX(),
            this.getYieldCurve(),
            this.getSP500vsMA(),
            this.getBitcoinData(),
            this.getScrapedData()
        ]);

        const results = {
            live: {},
            estimated: {},
            errors: []
        };

        // Process VIX
        if (vix) {
            results.live.vix = vix;
        } else {
            results.errors.push('VIX');
            results.estimated.vix = { value: 20, source: 'Fallback' };
        }

        // Process Yield Curve
        if (yieldCurve) {
            results.live.yieldCurve = yieldCurve;
        } else {
            results.errors.push('Yield Curve');
            results.estimated.yieldCurve = { value: 0, source: 'Fallback' };
        }

        // Process S&P 500 vs MA
        if (sp500MA) {
            results.live.sp500MA = sp500MA;
        } else {
            results.errors.push('S&P 500 vs MA');
            results.estimated.sp500MA = { value: 0, source: 'Fallback' };
        }

        // Process Bitcoin
        if (bitcoin) {
            results.live.btcDrawdown = bitcoin;
        } else {
            results.errors.push('Bitcoin');
            results.estimated.btcDrawdown = { value: 25, source: 'Fallback' };
        }

        // Process scraped data (CAPE, Put/Call, Market Breadth)
        if (scraped) {
            // CAPE
            if (scraped.cape && scraped.cape.success) {
                results.live.cape = {
                    value: scraped.cape.value,
                    source: scraped.cape.source,
                    date: scraped.cape.date
                };
            } else {
                results.errors.push('CAPE');
                results.estimated.cape = { value: 33.5, source: 'Fallback' };
            }

            // Put/Call Ratio
            if (scraped.putcall && scraped.putcall.success) {
                results.live.putCallRatio = {
                    value: scraped.putcall.value,
                    source: scraped.putcall.source,
                    date: scraped.putcall.date
                };
            } else {
                results.errors.push('Put/Call');
                results.estimated.putCallRatio = { value: 0.75, source: 'Fallback' };
            }

            // Market Breadth
            if (scraped.breadth && scraped.breadth.success) {
                results.live.marketBreadth = {
                    value: scraped.breadth.value,
                    source: scraped.breadth.source,
                    date: scraped.breadth.date
                };
            } else {
                results.errors.push('Market Breadth');
                results.estimated.marketBreadth = { value: 55, source: 'Fallback' };
            }
        } else {
            // Scraper not available - use fallbacks
            console.warn('Scraper server not available. Start it with: cd server && npm start');
            results.errors.push('CAPE', 'Put/Call', 'Market Breadth');
            results.estimated.cape = { value: 33.5, source: 'Fallback (start scraper server)' };
            results.estimated.putCallRatio = { value: 0.75, source: 'Fallback (start scraper server)' };
            results.estimated.marketBreadth = { value: 55, source: 'Fallback (start scraper server)' };
        }

        return results;
    }
};

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MarketDataAPI;
}
