document.addEventListener('DOMContentLoaded', () => {
    // Sliders
    const supportInput = document.getElementById('min-support');
    const confidenceInput = document.getElementById('min-confidence');
    
    const supportVal = document.getElementById('support-val');
    const confidenceVal = document.getElementById('confidence-val');

    // Dynamic slider label values
    supportInput.addEventListener('input', () => {
        supportVal.innerText = `${Math.round(supportInput.value * 100)}%`;
    });

    confidenceInput.addEventListener('input', () => {
        confidenceVal.innerText = `${Math.round(confidenceInput.value * 100)}%`;
    });

    // Run Analysis Form
    const configForm = document.getElementById('analysis-config-form');
    configForm.addEventListener('submit', (e) => {
        e.preventDefault();
        runMarketBasketAnalysis();
    });

    // Execute initial load
    runMarketBasketAnalysis();
});

async function runMarketBasketAnalysis() {
    const minSupport = document.getElementById('min-support').value;
    const minConfidence = document.getElementById('min-confidence').value;
    
    const rulesTableBody = document.getElementById('rules-table-body');
    const itemsetsTableBody = document.getElementById('itemsets-table-body');
    const insightsContainer = document.getElementById('ai-insights-container');

    // Show loaders
    const loaderHtml = `
        <tr>
            <td colspan="100" class="text-center py-4">
                <div class="loader-spinner"></div> Computing Apriori algorithm...
            </td>
        </tr>
    `;
    rulesTableBody.innerHTML = loaderHtml;
    itemsetsTableBody.innerHTML = loaderHtml;
    
    insightsContainer.innerHTML = `
        <div class="text-center py-4 text-muted">
            <i class="fa-solid fa-spinner fa-spin fa-2x mb-3 text-violet"></i>
            <p>Evaluating rules database and compiling suggestions...</p>
        </div>
    `;

    try {
        const url = `/api/analysis?min_support=${minSupport}&min_confidence=${minConfidence}`;
        const res = await fetch(url);
        const data = await res.json();
        
        renderItemsets(data.frequent_itemsets);
        renderRules(data.rules);
        renderAIInsights(data.insights);

    } catch (err) {
        console.error('Failed to run market basket analysis:', err);
        const errorHtml = `
            <tr>
                <td colspan="100" class="text-center text-danger py-4">
                    <i class="fa-solid fa-circle-xmark"></i> Computation error. Check console logs.
                </td>
            </tr>
        `;
        rulesTableBody.innerHTML = errorHtml;
        itemsetsTableBody.innerHTML = errorHtml;
        insightsContainer.innerHTML = `
            <div class="text-center py-4 text-danger">
                <i class="fa-solid fa-triangle-exclamation fa-2x mb-2"></i>
                <p>Failed to generate suggestions.</p>
            </div>
        `;
    }
}

function renderItemsets(itemsets) {
    const tableBody = document.getElementById('itemsets-table-body');
    if (!itemsets || itemsets.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="2" class="text-center text-muted py-4">No frequent itemsets found at this support level. Try lowering support.</td>
            </tr>
        `;
        return;
    }

    let html = '';
    itemsets.forEach(itemset => {
        const itemsJoined = itemset.items.map(i => `<span class="badge">${i}</span>`).join(' + ');
        const supportPercent = (itemset.support * 100).toFixed(1);
        
        html += `
            <tr>
                <td><div class="flex flex-wrap gap-4 align-center">${itemsJoined}</div></td>
                <td class="text-right font-semibold">${supportPercent}% support (${itemset.support.toFixed(3)})</td>
            </tr>
        `;
    });
    tableBody.innerHTML = html;
}

function renderRules(rules) {
    const tableBody = document.getElementById('rules-table-body');
    if (!rules || rules.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="5" class="text-center text-muted py-4">No association rules found. Try lowering support or confidence thresholds.</td>
            </tr>
        `;
        return;
    }

    let html = '';
    rules.forEach(rule => {
        const ant = rule.antecedents.join(', ');
        const cons = rule.consequents.join(', ');
        const supPercent = (rule.support * 100).toFixed(1);
        const confPercent = (rule.confidence * 100).toFixed(1);
        
        html += `
            <tr>
                <td><span class="font-semibold text-primary">${ant}</span></td>
                <td><span class="font-semibold text-success">${cons}</span></td>
                <td class="text-right">${supPercent}%</td>
                <td class="text-right"><strong>${confPercent}%</strong></td>
                <td class="text-right font-semibold text-warning">${rule.lift.toFixed(2)}x</td>
            </tr>
        `;
    });
    tableBody.innerHTML = html;
}

function renderAIInsights(insights) {
    const container = document.getElementById('ai-insights-container');
    if (!insights || insights.length === 0) {
        container.innerHTML = `
            <div class="text-center py-4 text-muted">
                No insights could be generated. Discover some rules first.
            </div>
        `;
        return;
    }

    let html = '';
    insights.forEach(insight => {
        let icon = '<i class="fa-solid fa-circle-info text-primary"></i>';
        if (insight.type === 'success') {
            icon = '<i class="fa-solid fa-wand-magic-sparkles text-success animate-pulse"></i>';
        } else if (insight.type === 'warning') {
            icon = '<i class="fa-solid fa-lightbulb text-warning"></i>';
        }
        
        html += `
            <div class="insight-card ${insight.type}">
                <div class="insight-title">
                    ${icon}
                    <span>${insight.title}</span>
                </div>
                <div class="insight-text">${insight.text}</div>
            </div>
        `;
    });
    
    container.innerHTML = html;
}
