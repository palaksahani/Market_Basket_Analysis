import os
import json
import pandas as pd
from mlxtend.preprocessing import TransactionEncoder
from mlxtend.frequent_patterns import apriori, association_rules

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
PRODUCTS_FILE = os.path.join(DATA_DIR, 'products.json')
TRANSACTIONS_FILE = os.path.join(DATA_DIR, 'transactions.json')

def main():
    print("=== Market Basket Analysis Verification ===")
    
    # Check data files
    if not os.path.exists(PRODUCTS_FILE) or not os.path.exists(TRANSACTIONS_FILE):
        print("Error: Sample data files are missing.")
        return
        
    with open(PRODUCTS_FILE, 'r') as f:
        products = json.load(f)
    with open(TRANSACTIONS_FILE, 'r') as f:
        transactions = json.load(f)
        
    print(f"Loaded {len(products)} products and {len(transactions)} transactions.")
    
    prod_dict = {p['id']: p['name'] for p in products}
    
    # Map transaction product IDs to product names
    tx_list = []
    for tx in transactions:
        names = [prod_dict[pid] for pid in tx['products'] if pid in prod_dict]
        tx_list.append(names)
        
    # Transaction Encoding
    te = TransactionEncoder()
    te_ary = te.fit(tx_list).transform(tx_list)
    df = pd.DataFrame(te_ary, columns=te.columns_)
    
    # Run Apriori
    print("\nRunning Apriori with min_support=0.1...")
    frequent_itemsets = apriori(df, min_support=0.1, use_colnames=True)
    print(f"Discovered {len(frequent_itemsets)} frequent itemsets:")
    for idx, row in frequent_itemsets.iterrows():
        print(f" - {list(row['itemsets'])}: support={row['support']:.3f}")
        
    # Run Association Rules
    print("\nExtracting Association Rules with min_confidence=0.3...")
    try:
        rules = association_rules(frequent_itemsets, metric="confidence", min_threshold=0.3)
        print(f"Discovered {len(rules)} association rules:")
        for idx, row in rules.iterrows():
            ant = list(row['antecedents'])
            cons = list(row['consequents'])
            print(f" - {ant} -> {cons}: support={row['support']:.3f}, confidence={row['confidence']:.3f}, lift={row['lift']:.3f}")
    except Exception as e:
        print(f"Failed to generate association rules: {e}")
        
    print("\n=== Verification Completed ===")

if __name__ == '__main__':
    main()
