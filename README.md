# Market Crash Risk Dashboard

A bold, modern dashboard that helps unsophisticated investors quickly understand the current risk of a market crash or significant correction.

## Features

- **Central Risk Gauge**: Large animated gauge showing overall crash risk score (0-100)
- **Key Indicators**: 7 market indicators with plain-English explanations
- **Historical Context**: Comparisons to past market crashes
- **Educational Guidance**: Risk-appropriate suggestions for investors

## Indicators Tracked

| Indicator | What it measures |
|-----------|------------------|
| VIX (Fear Index) | Market volatility expectations |
| Shiller CAPE Ratio | Valuations vs historical earnings |
| Yield Curve (10Y-2Y) | Treasury spread - recession predictor |
| S&P 500 vs 200-day MA | Trend health |
| Put/Call Ratio | Investor sentiment/hedging |
| Market Breadth | Participation in rally |
| Bitcoin Drawdown | Risk appetite sentiment |

## Quick Start

1. Clone or download this repository
2. Open `index.html` in a web browser
3. No build step or server required!

```bash
# If you have Python installed, you can run a local server:
python -m http.server 8000
# Then visit http://localhost:8000
```

## Project Structure

```
crash-dashboard-claude/
├── index.html          # Main page
├── css/
│   └── styles.css      # All styling (dark theme)
├── js/
│   ├── app.js          # Main application logic
│   ├── indicators.js   # Indicator calculations & thresholds
│   └── charts.js       # Gauge visualization
├── data/
│   └── mock-data.json  # Sample data & scenarios
└── README.md           # This file
```

## Technical Details

- **Stack**: Vanilla HTML, CSS, JavaScript (no dependencies)
- **Theme**: Dark mode with risk-colored accents
- **Responsive**: Works on desktop, tablet, and mobile
- **Data**: Currently uses mock data, structured for easy API integration

## Extending with Real Data

The code is structured to easily swap mock data for real API calls. Edit `fetchMarketData()` in `app.js`:

```javascript
async function fetchMarketData() {
    // Replace with actual API calls
    const vix = await fetch('your-api/vix').then(r => r.json());
    // ... etc
    return { vix, cape, yieldCurve, ... };
}
```

### Potential Data Sources

- **VIX**: Yahoo Finance, CBOE
- **CAPE**: Shiller's website, Quandl
- **Yield Curve**: FRED (Federal Reserve Economic Data)
- **S&P 500 data**: Yahoo Finance, Alpha Vantage
- **Bitcoin**: CoinGecko, CoinMarketCap

## Risk Level Thresholds

| Score | Level | Color |
|-------|-------|-------|
| 0-25 | Low Risk | Green |
| 26-45 | Moderate | Amber |
| 46-65 | Elevated | Amber |
| 66-80 | High | Orange |
| 81-100 | Extreme | Red |

## Disclaimer

This dashboard is for **educational purposes only** and does not constitute financial advice. Past performance and historical patterns do not guarantee future results. Always consult with a qualified financial advisor before making investment decisions.

## License

MIT License - feel free to use, modify, and distribute.
