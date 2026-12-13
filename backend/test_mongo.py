import os

from pymongo import MongoClient

mongo_uri = os.environ.get("MONGODB_URI")
if not mongo_uri:
    raise RuntimeError("MONGODB_URI environment variable is required")

client = MongoClient(mongo_uri)
db = client["test"]
txs = db.transactions.find().limit(5)
for tx in txs:
    print(f"TX {tx.get('_id')}: risk_score={tx.get('riskScore')}, gnn={tx.get('gnnScore')}, eif={tx.get('unsupervisedScore')}")
