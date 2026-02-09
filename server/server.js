const express = require('express');
const cors = require('cors');
const axios = require('axios');
const cheerio = require('cheerio');
const path = require('path');

const app = express();
const PORT = 3001;

// Enable CORS for frontend
app.use(cors());

// Serve static files from parent directory (the dashboard)
app.use(express.static(path.join(__dirname, '..')));

// Cache to avoid hammering sources
const cache = {
    data: {},
    timestamps: {},
    TTL: 15 * 60 * 1000 // 15 minutes
};

function isCacheValid(key) {
    return cache.timestamps[key] && (Date.now() - cache.timestamps[key] < cache.TTL);
}

function setCache(key, data) {
    cache.data[key] = data;
    cache.timestamps[key] = Date.now();
}

// User agent to avoid being blocked
const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
};

/**
 * Scrape CAPE ratio from multpl.com
 */
async function scrapeCAPE() {
    if (isCacheValid('cape')) {
        return cache.data['cape'];
    }

    try {
        const response = await axios.get('https://www.multpl.com/shiller-pe', { headers });
        const $ = cheerio.load(response.data);

        // Look for "Current Shiller PE Ratio: XX.XX" pattern in the page text
        const bodyText = $('body').text();
        const match = bodyText.match(/Current\s+Shiller\s+PE\s+Ratio[:\s]+(\d+\.?\d*)/i);

        let value = null;
        if (match) {
            value = parseFloat(match[1]);
        }

        // Fallback: try to find big number in #current or similar
        if (!value || isNaN(value)) {
            const bigNum = $('#current, .current-value, .big-number').first().text().trim();
            value = parseFloat(bigNum);
        }

        if (!value || isNaN(value)) {
            throw new Error('Could not parse CAPE value');
        }

        const result = {
            value,
            source: 'multpl.com',
            date: new Date().toISOString().split('T')[0],
            success: true
        };

        setCache('cape', result);
        return result;
    } catch (error) {
        console.error('Error scraping CAPE:', error.message);
        return { success: false, error: error.message };
    }
}

/**
 * Get Put/Call ratio
 * Note: Free sources for this data are limited. CBOE requires subscription.
 * This uses a reasonable estimate that should be manually updated.
 */
async function scrapePutCall() {
    if (isCacheValid('putcall')) {
        return cache.data['putcall'];
    }

    // Unfortunately, free put/call ratio APIs are not readily available
    // CBOE data requires a subscription, and most free sites block scraping
    // Return a reasonable default with a note to update manually
    //
    // You can update this value by checking:
    // - https://ycharts.com/indicators/cboe_equity_put_call_ratio
    // - https://www.barchart.com (with subscription)
    // - Bloomberg terminal

    const result = {
        value: 0.85, // Reasonable mid-range value
        source: 'Manual estimate',
        date: new Date().toISOString().split('T')[0],
        success: true,
        note: 'Update manually - CBOE data requires subscription'
    };

    setCache('putcall', result);
    return result;
}

/**
 * Scrape Market Breadth from Barchart ($MMTH)
 */
async function scrapeMarketBreadth() {
    if (isCacheValid('breadth')) {
        return cache.data['breadth'];
    }

    try {
        const response = await axios.get('https://www.barchart.com/stocks/quotes/$MMTH', { headers });
        const $ = cheerio.load(response.data);

        let value = null;

        // The page shows the price as a decimal like 62.56 representing the percentage
        // Look for the main price value in various possible locations
        const bodyText = $('body').text();

        // Pattern 1: Look for a number near "last" or "price" context (format: XX.XX)
        const priceMatch = bodyText.match(/(?:last|price)[:\s]*(\d{1,2}\.\d{2})/i);
        if (priceMatch) {
            value = parseFloat(priceMatch[1]);
        }

        // Pattern 2: Find a standalone percentage-like number (20-100 range)
        if (!value) {
            const matches = bodyText.match(/\b(\d{2}\.\d{2})\b/g);
            if (matches) {
                for (const m of matches) {
                    const num = parseFloat(m);
                    if (num >= 10 && num <= 100) {
                        value = num;
                        break;
                    }
                }
            }
        }

        if (!value || isNaN(value)) {
            throw new Error('Could not find market breadth value');
        }

        const result = {
            value,
            source: 'Barchart ($MMTH)',
            date: new Date().toISOString().split('T')[0],
            success: true
        };

        setCache('breadth', result);
        return result;
    } catch (error) {
        console.error('Error scraping Market Breadth:', error.message);
        return { success: false, error: error.message };
    }
}

// API Routes

app.get('/api/cape', async (req, res) => {
    const data = await scrapeCAPE();
    res.json(data);
});

app.get('/api/putcall', async (req, res) => {
    const data = await scrapePutCall();
    res.json(data);
});

app.get('/api/breadth', async (req, res) => {
    const data = await scrapeMarketBreadth();
    res.json(data);
});

app.get('/api/all', async (req, res) => {
    const [cape, putcall, breadth] = await Promise.all([
        scrapeCAPE(),
        scrapePutCall(),
        scrapeMarketBreadth()
    ]);

    res.json({
        cape,
        putcall,
        breadth,
        timestamp: new Date().toISOString()
    });
});

// FRED API proxy (to avoid CORS issues)
const FRED_API_KEY = 'a215ba40ab244cf996d9cd59d2d68888';
const FRED_BASE_URL = 'https://api.stlouisfed.org/fred/series/observations';

app.get('/api/fred/:series', async (req, res) => {
    const { series } = req.params;
    const limit = req.query.limit || 1;

    try {
        const response = await axios.get(FRED_BASE_URL, {
            params: {
                series_id: series,
                api_key: FRED_API_KEY,
                file_type: 'json',
                sort_order: 'desc',
                limit: limit
            }
        });
        res.json(response.data);
    } catch (error) {
        console.error(`Error fetching FRED ${series}:`, error.message);
        res.status(500).json({ error: error.message });
    }
});

// CoinGecko proxy (to avoid CORS issues)
app.get('/api/bitcoin', async (req, res) => {
    try {
        const response = await axios.get(
            'https://api.coingecko.com/api/v3/coins/bitcoin?localization=false&tickers=false&community_data=false&developer_data=false',
            { headers }
        );
        const data = response.data;
        const currentPrice = data.market_data.current_price.usd;
        const ath = data.market_data.ath.usd;
        const drawdown = ((ath - currentPrice) / ath) * 100;

        res.json({
            value: Math.round(drawdown * 10) / 10,
            currentPrice: Math.round(currentPrice),
            ath: Math.round(ath),
            source: 'CoinGecko',
            success: true
        });
    } catch (error) {
        console.error('Error fetching Bitcoin:', error.message);
        res.status(500).json({ error: error.message, success: false });
    }
});

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'ok', uptime: process.uptime() });
});

app.listen(PORT, () => {
    console.log(`
╔════════════════════════════════════════════════════╗
║  Market Data Scraper Server                        ║
║  Running on http://localhost:${PORT}                   ║
╠════════════════════════════════════════════════════╣
║  Endpoints:                                        ║
║    GET /api/cape     - Shiller CAPE Ratio          ║
║    GET /api/putcall  - Put/Call Ratio              ║
║    GET /api/breadth  - Market Breadth              ║
║    GET /api/all      - All indicators              ║
║    GET /health       - Server status               ║
╚════════════════════════════════════════════════════╝
    `);
});
