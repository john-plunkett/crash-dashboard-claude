/**
 * Charts and Visualization Module
 * Handles gauge rendering and animations
 */

const GaugeChart = {
    // SVG path calculation for arc
    describeArc(x, y, radius, startAngle, endAngle) {
        const start = this.polarToCartesian(x, y, radius, endAngle);
        const end = this.polarToCartesian(x, y, radius, startAngle);
        const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";

        return [
            "M", start.x, start.y,
            "A", radius, radius, 0, largeArcFlag, 0, end.x, end.y
        ].join(" ");
    },

    polarToCartesian(centerX, centerY, radius, angleInDegrees) {
        const angleInRadians = (angleInDegrees - 90) * Math.PI / 180.0;
        return {
            x: centerX + (radius * Math.cos(angleInRadians)),
            y: centerY + (radius * Math.sin(angleInRadians))
        };
    },

    /**
     * Initialize gauge with gradient
     */
    initGauge() {
        const svg = document.querySelector('.gauge-svg');
        if (!svg) return;

        // Add gradient definition
        const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');

        // Create linear gradient that simulates the risk spectrum
        const gradient = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
        gradient.setAttribute('id', 'gaugeGradient');
        gradient.setAttribute('x1', '0%');
        gradient.setAttribute('y1', '0%');
        gradient.setAttribute('x2', '100%');
        gradient.setAttribute('y2', '0%');

        const stops = [
            { offset: '0%', color: '#10b981' },    // Green
            { offset: '35%', color: '#f59e0b' },   // Amber
            { offset: '65%', color: '#f97316' },   // Orange
            { offset: '100%', color: '#ef4444' }   // Red
        ];

        stops.forEach(stop => {
            const stopEl = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
            stopEl.setAttribute('offset', stop.offset);
            stopEl.setAttribute('stop-color', stop.color);
            gradient.appendChild(stopEl);
        });

        defs.appendChild(gradient);
        svg.insertBefore(defs, svg.firstChild);
    },

    /**
     * Update gauge to show risk score
     * @param {number} score - Risk score from 0-100
     */
    updateGauge(score) {
        const gaugeFill = document.getElementById('gaugeFill');
        const gaugeNeedle = document.getElementById('gaugeNeedle');

        if (!gaugeFill || !gaugeNeedle) return;

        // Calculate stroke-dashoffset for fill
        // Total arc length is approximately 251.2 (for 180-degree arc with radius 80)
        const totalLength = 251.2;
        const fillLength = (score / 100) * totalLength;
        const dashOffset = totalLength - fillLength;

        // Animate the fill
        gaugeFill.style.strokeDashoffset = dashOffset;

        // Calculate needle rotation
        // -90 degrees = 0 score (left)
        // 90 degrees = 100 score (right)
        const rotation = -90 + (score / 100) * 180;
        gaugeNeedle.style.transform = `rotate(${rotation}deg)`;
    },

    /**
     * Get color for risk level
     */
    getRiskColor(level) {
        const colors = {
            low: '#10b981',
            moderate: '#f59e0b',
            high: '#f97316',
            extreme: '#ef4444'
        };
        return colors[level] || colors.moderate;
    },

    /**
     * Animate number counting up
     */
    animateNumber(element, targetValue, duration = 1500) {
        const startValue = 0;
        const startTime = performance.now();

        const updateNumber = (currentTime) => {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);

            // Ease out cubic
            const easeOut = 1 - Math.pow(1 - progress, 3);
            const currentValue = Math.round(startValue + (targetValue - startValue) * easeOut);

            element.textContent = currentValue;

            if (progress < 1) {
                requestAnimationFrame(updateNumber);
            }
        };

        requestAnimationFrame(updateNumber);
    }
};

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = GaugeChart;
}
