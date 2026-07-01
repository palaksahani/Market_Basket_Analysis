document.addEventListener('DOMContentLoaded', () => {
    // Load Dashboard Statistics & Data
    loadDashboardData();
});

async function loadDashboardData() {
    try {
        // 1. Fetch analysis data (with low thresholds to show patterns if available)
        const analysisRes = await fetch('/api/analysis?min_support=0.05&min_confidence=0.15');
        const analysisData = await analysisRes.json();
        
        // 2. Fetch full transactions list
        const txRes = await fetch('/api/transactions');
        const transactions = await txRes.json();
        
        // Update stats counters
        document.getElementById('stat-products').innerText = analysisData.summary.total_products;
        document.getElementById('stat-transactions').innerText = analysisData.summary.total_transactions;
        document.getElementById('stat-itemsets').innerText = analysisData.summary.frequent_itemsets_count;
        document.getElementById('stat-rules').innerText = analysisData.summary.rules_count;

        // Render Dashboard Tables & Lists
        renderTopRules(analysisData.rules);
        renderRecentTransactions(transactions);
        renderPopularItems(transactions);

    } catch (err) {
        console.error('Error loading dashboard statistics:', err);
        showDashboardError();
    }
}

function renderTopRules(rules) {
    const tableBody = document.getElementById('dashboard-rules-table');
    if (!rules || rules.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="4" class="text-center text-muted py-4">
                    <i class="fa-solid fa-triangle-exclamation mb-2"></i><br>
                    No association patterns discovered yet. Add more transaction logs!
                </td>
            </tr>
        `;
        return;
    }
    
    // Sort by lift (highest first) and take top 4 rules
    const topRules = rules.slice(0, 4);
    
    let html = '';
    topRules.forEach(rule => {
        const ant = rule.antecedents.join(', ');
        const cons = rule.consequents.join(', ');
        const confPercent = (rule.confidence * 100).toFixed(0);
        
        html += `
            <tr>
                <td><span class="font-semibold text-primary">${ant}</span></td>
                <td><span class="font-semibold text-success">${cons}</span></td>
                <td>
                    <div class="flex align-center gap-4">
                        <div class="badge">${confPercent}%</div>
                    </div>
                </td>
                <td><strong>${rule.lift.toFixed(2)}x</strong></td>
            </tr>
        `;
    });
    
    tableBody.innerHTML = html;
}

function renderRecentTransactions(transactions) {
    const tableBody = document.getElementById('dashboard-tx-table');
    if (!transactions || transactions.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="4" class="text-center text-muted py-4">No transactions logged yet.</td>
            </tr>
        `;
        return;
    }
    
    // Reverse to show latest first, slice top 5
    const recent = [...transactions].reverse().slice(0, 5);
    
    let html = '';
    recent.forEach(tx => {
        const date = new Date(tx.timestamp).toLocaleString();
        const items = tx.products.join(', ');
        
        html += `
            <tr>
                <td><strong>${tx.id}</strong></td>
                <td>${date}</td>
                <td class="text-muted" title="${items}">
                    ${items.length > 50 ? items.substring(0, 50) + '...' : items}
                </td>
                <td class="text-right font-semibold text-success">$${tx.total.toFixed(2)}</td>
            </tr>
        `;
    });
    
    tableBody.innerHTML = html;
}

function renderPopularItems(transactions) {
    const container = document.getElementById('popular-items-container');
    if (!transactions || transactions.length === 0) {
        container.innerHTML = `<div class="text-center text-muted py-4">No item metrics.</div>`;
        return;
    }
    
    // Calculate popularity counts
    const counts = {};
    transactions.forEach(tx => {
        tx.products.forEach(pName => {
            counts[pName] = (counts[pName] || 0) + 1;
        });
    });
    
    // Convert to sorted array
    const sorted = Object.entries(counts)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
        
    let html = '';
    sorted.forEach((item, index) => {
        const rankClass = `top-${index + 1}`;
        html += `
            <div class="popular-item-row">
                <div class="popular-item-left">
                    <span class="popular-rank ${rankClass}">${index + 1}</span>
                    <div class="popular-details">
                        <span class="popular-name">${item.name}</span>
                    </div>
                </div>
                <span class="popular-count">${item.count} orders</span>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

function showDashboardError() {
    const tableBody = document.getElementById('dashboard-rules-table');
    tableBody.innerHTML = `
        <tr>
            <td colspan="4" class="text-center text-danger py-4">
                <i class="fa-solid fa-circle-exclamation mb-2"></i><br>
                Failed to load analysis overview from server API.
            </td>
        </tr>
    `;
}
