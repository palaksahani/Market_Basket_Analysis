document.addEventListener('DOMContentLoaded', () => {
    // Load initial products list
    loadProducts();

    // DOM Elements - Modals
    const addModal = document.getElementById('addProductModal');
    const editModal = document.getElementById('editProductModal');

    // DOM Elements - Buttons
    const openAddModalBtn = document.getElementById('openAddModalBtn');
    const closeAddModalBtn = document.getElementById('closeAddModalBtn');
    const cancelAddBtn = document.getElementById('cancelAddBtn');
    const closeEditModalBtn = document.getElementById('closeEditModalBtn');
    const cancelEditBtn = document.getElementById('cancelEditBtn');

    // DOM Elements - Forms
    const addProductForm = document.getElementById('addProductForm');
    const editProductForm = document.getElementById('editProductForm');

    // Modal Control: Open Add Modal
    openAddModalBtn.addEventListener('click', () => {
        addProductForm.reset();
        addModal.classList.add('active');
    });

    // Modal Control: Close Add Modal
    const closeAddModal = () => addModal.classList.remove('active');
    closeAddModalBtn.addEventListener('click', closeAddModal);
    cancelAddBtn.addEventListener('click', closeAddModal);

    // Modal Control: Close Edit Modal
    const closeEditModal = () => editModal.classList.remove('active');
    closeEditModalBtn.addEventListener('click', closeEditModal);
    cancelEditBtn.addEventListener('click', closeEditModal);

    // Form Submission: Add Product
    addProductForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const payload = {
            name: document.getElementById('add-name').value,
            category: document.getElementById('add-category').value,
            price: parseFloat(document.getElementById('add-price').value)
        };

        try {
            const res = await fetch('/api/products', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                closeAddModal();
                loadProducts();
            } else {
                const err = await res.json();
                alert(`Error: ${err.error || 'Failed to add product'}`);
            }
        } catch (err) {
            console.error('Failed to submit product:', err);
        }
    });

    // Form Submission: Edit Product
    editProductForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const pId = document.getElementById('edit-id').value;
        const payload = {
            name: document.getElementById('edit-name').value,
            category: document.getElementById('edit-category').value,
            price: parseFloat(document.getElementById('edit-price').value)
        };

        try {
            const res = await fetch(`/api/products/${pId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                closeEditModal();
                loadProducts();
            } else {
                const err = await res.json();
                alert(`Error: ${err.error || 'Failed to update product'}`);
            }
        } catch (err) {
            console.error('Failed to edit product:', err);
        }
    });
});

// Load products and render to DOM
async function loadProducts() {
    const tableBody = document.getElementById('products-table-body');
    
    try {
        const res = await fetch('/api/products');
        const products = await res.json();
        
        if (!products || products.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="5" class="text-center text-muted py-4">No products in inventory. Click "Add Product" to create one.</td>
                </tr>
            `;
            return;
        }

        let html = '';
        products.forEach(p => {
            html += `
                <tr>
                    <td><strong>${p.id}</strong></td>
                    <td class="font-semibold">${p.name}</td>
                    <td><span class="badge">${p.category}</span></td>
                    <td><strong>$${p.price.toFixed(2)}</strong></td>
                    <td class="text-right">
                        <div class="table-actions">
                            <button class="btn btn-outline btn-sm btn-icon" onclick="openEditModal('${p.id}', '${p.name.replace(/'/g, "\\'")}', '${p.category}', ${p.price})" title="Edit Product">
                                <i class="fa-solid fa-pen"></i>
                            </button>
                            <button class="btn btn-danger btn-sm btn-icon" onclick="deleteProduct('${p.id}')" title="Delete Product">
                                <i class="fa-solid fa-trash"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        });
        tableBody.innerHTML = html;

    } catch (err) {
        console.error('Failed to load products list:', err);
        tableBody.innerHTML = `
            <tr>
                <td colspan="5" class="text-center text-danger py-4">Failed to load products list from server.</td>
            </tr>
        `;
    }
}

// Global modal triggers for tables actions
function openEditModal(id, name, category, price) {
    document.getElementById('edit-id').value = id;
    document.getElementById('edit-name').value = name;
    document.getElementById('edit-category').value = category;
    document.getElementById('edit-price').value = price;
    
    document.getElementById('editProductModal').classList.add('active');
}

async function deleteProduct(id) {
    if (!confirm(`Are you sure you want to delete product ${id}? This may affect association rule outputs.`)) {
        return;
    }
    
    try {
        const res = await fetch(`/api/products/${id}`, { method: 'DELETE' });
        if (res.ok) {
            loadProducts();
        } else {
            const err = await res.json();
            alert(`Error: ${err.error || 'Failed to delete product.'}`);
        }
    } catch (err) {
        console.error('Error deleting product:', err);
    }
}
