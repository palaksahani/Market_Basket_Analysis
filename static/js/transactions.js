let allProducts = [];

document.addEventListener('DOMContentLoaded', () => {
    // Load initial data
    loadTransactions();

    // DOM Elements - Modals
    const txModal = document.getElementById('addTxModal');
    const openTxModalBtn = document.getElementById('openTxModalBtn');
    const closeTxModalBtn = document.getElementById('closeTxModalBtn');
    const cancelTxBtn = document.getElementById('cancelTxBtn');

    // DOM Elements - Form & Checkbox Search
    const addTxForm = document.getElementById('addTxForm');
    const productSearchInput = document.getElementById('productSearchInput');

    // Open Modal and load product checklist
    openTxModalBtn.addEventListener('click', async () => {
        addTxForm.reset();
        productSearchInput.value = '';
        document.getElementById('selected-count').innerText = '0';
        document.getElementById('selected-total').innerText = '$0.00';
        document.getElementById('saveTxBtn').disabled = true;
        
        await loadProductChecklist();
        txModal.classList.add('active');
    });

    // Close Modal Control
    const closeTxModal = () => txModal.classList.remove('active');
    closeTxModalBtn.addEventListener('click', closeTxModal);
    cancelTxBtn.addEventListener('click', closeTxModal);

    // Search filter trigger
    productSearchInput.addEventListener('input', () => {
        filterProductChecklist(productSearchInput.value);
    });

    // Submit transaction
    addTxForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const selectedCheckboxes = document.querySelectorAll('.product-cb:checked');
        const selectedProductIds = Array.from(selectedCheckboxes).map(cb => cb.value);

        if (selectedProductIds.length === 0) {
            alert('Please select at least one product.');
            return;
        }

        try {
            const res = await fetch('/api/transactions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ products: selectedProductIds })
            });

            if (res.ok) {
                closeTxModal();
                loadTransactions();
            } else {
                const err = await res.json();
                alert(`Error: ${err.error || 'Failed to record transaction.'}`);
            }
        } catch (err) {
            console.error('Error recording transaction:', err);
        }
    });
});

async function loadTransactions() {
    const tableBody = document.getElementById('transactions-table-body');
    
    try {
        const res = await fetch('/api/transactions');
        const transactions = await res.json();
        
        if (!transactions || transactions.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="4" class="text-center text-muted py-4">No transactions found. Click "Log Transaction" to register one.</td>
                </tr>
            `;
            return;
        }

        let html = '';
        // Display newest transactions first
        [...transactions].reverse().forEach(tx => {
            const date = new Date(tx.timestamp).toLocaleString();
            const productsList = tx.products.map(name => `<span class="badge">${name}</span>`).join(' ');
            
            html += `
                <tr>
                    <td><strong>${tx.id}</strong></td>
                    <td>${date}</td>
                    <td><div class="flex flex-wrap gap-4">${productsList}</div></td>
                    <td class="text-right font-semibold text-success">$${tx.total.toFixed(2)}</td>
                </tr>
            `;
        });
        tableBody.innerHTML = html;

    } catch (err) {
        console.error('Error loading transaction records:', err);
        tableBody.innerHTML = `
            <tr>
                <td colspan="4" class="text-center text-danger py-4">Failed to load transactions list from server.</td>
            </tr>
        `;
    }
}

async function loadProductChecklist() {
    const container = document.getElementById('productsChecklist');
    
    try {
        const res = await fetch('/api/products');
        allProducts = await res.json();
        
        if (!allProducts || allProducts.length === 0) {
            container.innerHTML = `
                <div class="text-center py-4 text-muted">
                    No products available. Add products to the catalog first.
                </div>
            `;
            return;
        }

        renderChecklist(allProducts);

    } catch (err) {
        console.error('Failed to load product checklist:', err);
        container.innerHTML = `
            <div class="text-center py-4 text-danger">
                Failed to populate products checklist.
            </div>
        `;
    }
}

function renderChecklist(products) {
    const container = document.getElementById('productsChecklist');
    let html = '';
    
    products.forEach(p => {
        html += `
            <div class="checklist-item" id="cb-item-${p.id}" onclick="toggleCheck('${p.id}')">
                <div class="checklist-item-left">
                    <input type="checkbox" class="product-cb" value="${p.id}" id="cb-${p.id}" onclick="event.stopPropagation(); updateSelectionSummary();">
                    <div class="checklist-item-details">
                        <span class="item-name">${p.name}</span>
                        <span class="item-category">${p.category}</span>
                    </div>
                </div>
                <span class="item-price">$${p.price.toFixed(2)}</span>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

function toggleCheck(pId) {
    const cb = document.getElementById(`cb-${pId}`);
    if (cb) {
        cb.checked = !cb.checked;
        updateSelectionSummary();
    }
}

function filterProductChecklist(query) {
    const lowercaseQuery = query.toLowerCase();
    const items = document.querySelectorAll('.checklist-item');
    
    allProducts.forEach(p => {
        const el = document.getElementById(`cb-item-${p.id}`);
        if (!el) return;
        
        const matchesName = p.name.toLowerCase().includes(lowercaseQuery);
        const matchesCategory = p.category.toLowerCase().includes(lowercaseQuery);
        
        if (matchesName || matchesCategory) {
            el.style.display = 'flex';
        } else {
            el.style.display = 'none';
        }
    });
}

function updateSelectionSummary() {
    const checkedCbs = document.querySelectorAll('.product-cb:checked');
    const selectedCount = checkedCbs.length;
    
    let total = 0.0;
    checkedCbs.forEach(cb => {
        const pId = cb.value;
        const prodObj = allProducts.find(p => p.id === pId);
        if (prodObj) {
            total += prodObj.price;
        }
    });

    document.getElementById('selected-count').innerText = selectedCount;
    document.getElementById('selected-total').innerText = `$${total.toFixed(2)}`;
    
    // Toggle submit button
    const submitBtn = document.getElementById('saveTxBtn');
    submitBtn.disabled = selectedCount === 0;
}
