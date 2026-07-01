import os
os.environ["OPENBLAS_NUM_THREADS"] = "1"
import json
import datetime
from flask import Flask, render_template, jsonify, request
import pandas as pd
from mlxtend.preprocessing import TransactionEncoder
from mlxtend.frequent_patterns import apriori, association_rules

app = Flask(__name__)

# File paths for storing data
DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
PRODUCTS_FILE = os.path.join(DATA_DIR, 'products.json')
TRANSACTIONS_FILE = os.path.join(DATA_DIR, 'transactions.json')

# Helper to ensure data directory and files exist
def init_data_files():
    if not os.path.exists(DATA_DIR):
        os.makedirs(DATA_DIR)
    
    # Initialize empty products file if it doesn't exist
    if not os.path.exists(PRODUCTS_FILE):
        with open(PRODUCTS_FILE, 'w') as f:
            json.dump([], f, indent=2)
            
    # Initialize empty transactions file if it doesn't exist
    if not os.path.exists(TRANSACTIONS_FILE):
        with open(TRANSACTIONS_FILE, 'w') as f:
            json.dump([], f, indent=2)

# Load data helper functions
def load_products():
    init_data_files()
    try:
        with open(PRODUCTS_FILE, 'r') as f:
            return json.load(f)
    except Exception:
        return []

def save_products(products):
    init_data_files()
    with open(PRODUCTS_FILE, 'w') as f:
        json.dump(products, f, indent=2)

def load_transactions():
    init_data_files()
    try:
        with open(TRANSACTIONS_FILE, 'r') as f:
            return json.load(f)
    except Exception:
        return []

def save_transactions(transactions):
    init_data_files()
    with open(TRANSACTIONS_FILE, 'w') as f:
        json.dump(transactions, f, indent=2)

# --- Template Routes ---

@app.route('/')
def dashboard():
    return render_template('dashboard.html')

@app.route('/products')
def products_page():
    return render_template('products.html')

@app.route('/transactions')
def transactions_page():
    return render_template('transactions.html')

@app.route('/analysis')
def analysis_page():
    return render_template('analysis.html')

# --- API Endpoints ---

# Products CRUD
@app.route('/api/products', methods=['GET'])
def get_products():
    return jsonify(load_products())

@app.route('/api/products', methods=['POST'])
def add_product():
    products = load_products()
    data = request.json
    
    if not data or not data.get('name') or not data.get('price'):
        return jsonify({"error": "Product name and price are required."}), 400
        
    # Generate unique ID
    existing_ids = [int(p['id'][1:]) for p in products if p['id'].startswith('P') and p['id'][1:].isdigit()]
    next_id = max(existing_ids) + 1 if existing_ids else 1
    p_id = f"P{next_id:03d}"
    
    new_product = {
        "id": p_id,
        "name": data['name'],
        "category": data.get('category', 'General'),
        "price": float(data['price'])
    }
    
    products.append(new_product)
    save_products(products)
    return jsonify(new_product), 201

@app.route('/api/products/<product_id>', methods=['PUT'])
def edit_product(product_id):
    products = load_products()
    data = request.json
    
    product_idx = next((i for i, p in enumerate(products) if p['id'] == product_id), None)
    if product_idx is None:
        return jsonify({"error": "Product not found"}), 404
        
    products[product_idx]['name'] = data.get('name', products[product_idx]['name'])
    products[product_idx]['category'] = data.get('category', products[product_idx]['category'])
    products[product_idx]['price'] = float(data.get('price', products[product_idx]['price']))
    
    save_products(products)
    return jsonify(products[product_idx])

@app.route('/api/products/<product_id>', methods=['DELETE'])
def delete_product(product_id):
    products = load_products()
    new_products = [p for p in products if p['id'] != product_id]
    
    if len(new_products) == len(products):
        return jsonify({"error": "Product not found"}), 404
        
    save_products(new_products)
    return jsonify({"success": True, "message": f"Product {product_id} deleted."})

# Transactions Endpoints
@app.route('/api/transactions', methods=['GET'])
def get_transactions():
    transactions = load_transactions()
    products = load_products()
    prod_dict = {p['id']: p for p in products}
    
    # Enrich transaction data with product names and total calculation
    enriched_transactions = []
    for t in transactions:
        t_products = []
        total_value = 0.0
        for pid in t.get('products', []):
            if pid in prod_dict:
                t_products.append(prod_dict[pid]['name'])
                total_value += prod_dict[pid]['price']
            else:
                t_products.append(f"Unknown Product ({pid})")
                
        enriched_transactions.append({
            "id": t['id'],
            "timestamp": t.get('timestamp', ''),
            "product_ids": t.get('products', []),
            "products": t_products,
            "total": round(total_value, 2)
        })
    return jsonify(enriched_transactions)

@app.route('/api/transactions', methods=['POST'])
def add_transaction():
    transactions = load_transactions()
    data = request.json
    
    if not data or not data.get('products') or len(data['products']) == 0:
        return jsonify({"error": "At least one product must be selected."}), 400
        
    # Generate unique ID
    existing_ids = [int(t['id'][1:]) for t in transactions if t['id'].startswith('T') and t['id'][1:].isdigit()]
    next_id = max(existing_ids) + 1 if existing_ids else 1
    t_id = f"T{next_id:03d}"
    
    new_transaction = {
        "id": t_id,
        "timestamp": datetime.datetime.now().strftime("%Y-%m-%dT%H:%M:%SZ"),
        "products": data['products']
    }
    
    transactions.append(new_transaction)
    save_transactions(transactions)
    
    # Return enriched version of the created transaction
    products = load_products()
    prod_dict = {p['id']: p for p in products}
    t_products = [prod_dict[pid]['name'] for pid in data['products'] if pid in prod_dict]
    total_value = sum(prod_dict[pid]['price'] for pid in data['products'] if pid in prod_dict)
    
    return jsonify({
        "id": t_id,
        "timestamp": new_transaction['timestamp'],
        "product_ids": data['products'],
        "products": t_products,
        "total": round(total_value, 2)
    }), 201

# Market Basket Analysis Endpoint
@app.route('/api/analysis', methods=['GET'])
def run_analysis():
    products = load_products()
    transactions = load_transactions()
    
    prod_dict = {p['id']: p for p in products}
    
    # 1. Translate transactions from IDs to product names
    transaction_list = []
    for t in transactions:
        items = [prod_dict[pid]['name'] for pid in t.get('products', []) if pid in prod_dict]
        if items:
            transaction_list.append(items)
            
    # Statistics counts for dashboard
    num_products = len(products)
    num_transactions = len(transactions)
    
    # Handle empty/low data scenarios safely
    if not transaction_list or num_transactions < 2:
        return jsonify({
            "summary": {
                "total_products": num_products,
                "total_transactions": num_transactions,
                "frequent_itemsets_count": 0,
                "rules_count": 0
            },
            "frequent_itemsets": [],
            "rules": [],
            "insights": [
                {
                    "type": "info",
                    "title": "Insufficient Data",
                    "text": "Add at least 2 transactions with products to run the Market Basket Analysis."
                }
            ]
        })
        
    # Get parameters from query string
    min_support = float(request.args.get('min_support', 0.1))
    min_confidence = float(request.args.get('min_confidence', 0.3))
    
    # 2. Transaction encoding
    te = TransactionEncoder()
    te_ary = te.fit(transaction_list).transform(transaction_list)
    df = pd.DataFrame(te_ary, columns=te.columns_)
    
    # 3. Apriori algorithm
    frequent_itemsets = apriori(df, min_support=min_support, use_colnames=True)
    
    # Convert itemsets to lists for JSON serialization
    frequent_list = []
    for _, row in frequent_itemsets.iterrows():
        frequent_list.append({
            "items": list(row['itemsets']),
            "support": round(float(row['support']), 4)
        })
        
    # 4. Association Rules
    rules_list = []
    insights = []
    
    if not frequent_itemsets.empty:
        try:
            rules = association_rules(frequent_itemsets, metric="confidence", min_threshold=min_confidence)
            if not rules.empty:
                for _, row in rules.iterrows():
                    rules_list.append({
                        "antecedents": list(row['antecedents']),
                        "consequents": list(row['consequents']),
                        "support": round(float(row['support']), 4),
                        "confidence": round(float(row['confidence']), 4),
                        "lift": round(float(row['lift']), 4)
                    })
        except Exception:
            pass
            
    # Sort rules by lift descending
    rules_list = sorted(rules_list, key=lambda x: x['lift'], reverse=True)
    
    # 5. Generate AI Recommendations & Insights
    if rules_list:
        # Pick top rules to write nice actionable items
        for i, rule in enumerate(rules_list[:5]):
            ant_str = ", ".join(rule['antecedents'])
            con_str = ", ".join(rule['consequents'])
            lift = rule['lift']
            conf = rule['confidence'] * 100
            
            if lift > 1.5:
                insights.append({
                    "type": "success",
                    "title": f"Strong Association: {ant_str} ➔ {con_str}",
                    "text": f"Customers buying {ant_str} are {lift:.1f}x more likely to buy {con_str} (Confidence: {conf:.1f}%). Recommendation: Create a bundle deal or place them nearby on shelves."
                })
            elif lift > 1.0:
                insights.append({
                    "type": "warning",
                    "title": f"Upsell Alert: {ant_str} ➔ {con_str}",
                    "text": f"Cross-sell opportunity detected! When customers purchase {ant_str}, suggest adding {con_str} during checkout (Confidence: {conf:.1f}%)."
                })
            else:
                insights.append({
                    "type": "info",
                    "title": f"Item Link: {ant_str} & {con_str}",
                    "text": f"Moderate correlation between {ant_str} and {con_str}. Consider tracking customer response to bundled ads."
                })
    else:
        insights.append({
            "type": "info",
            "title": "No Rules Found",
            "text": "Try lowering the Minimum Support or Confidence thresholds to discover relationships between products."
        })
        
    return jsonify({
        "summary": {
            "total_products": num_products,
            "total_transactions": num_transactions,
            "frequent_itemsets_count": len(frequent_list),
            "rules_count": len(rules_list)
        },
        "frequent_itemsets": frequent_list,
        "rules": rules_list,
        "insights": insights
    })

if __name__ == '__main__':
    # Initialize JSON files with sample records if empty
    load_products()
    load_transactions()
    app.run(debug=True, port=5000)
