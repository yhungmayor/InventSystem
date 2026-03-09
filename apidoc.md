---
title: AI Inventory System API
emoji: 🏪
colorFrom: blue
colorTo: indigo
sdk: docker
pinned: false
app_port: 7860
---

# AI Inventory System API
**COMP1682 — Abdul Malik**

Base URL: `https://fatimaaa423-inventory-management-system.hf.space`

Interactive Docs: https://fatimaaa423-inventory-management-system.hf.space/docs

---

## All Endpoints

| Method | Full URL | Description |
|--------|----------|-------------|
| GET | https://fatimaaa423-inventory-management-system.hf.space/health | Health check |
| GET | https://fatimaaa423-inventory-management-system.hf.space/api/products | All product codes |
| POST | https://fatimaaa423-inventory-management-system.hf.space/api/forecast | FR5 — Sales forecast |
| GET | https://fatimaaa423-inventory-management-system.hf.space/api/risk/product/{code} | FR6 — Risk by product code |
| POST | https://fatimaaa423-inventory-management-system.hf.space/api/risk | FR6 — Risk from manual stats |
| GET | https://fatimaaa423-inventory-management-system.hf.space/api/recommend/both/{code} | FR7 — CF + Rules combined |
| POST | https://fatimaaa423-inventory-management-system.hf.space/api/recommend/cf | FR7 — Collaborative filtering |
| POST | https://fatimaaa423-inventory-management-system.hf.space/api/recommend/rules | FR7 — Association rules |

---

## FR5 — Sales Forecasting

### POST /api/forecast
```
POST https://fatimaaa423-inventory-management-system.hf.space/api/forecast
```
Request body:
```json
{
  "lag_1": 50,
  "lag_7": 45,
  "lag_14": 42,
  "lag_30": 38,
  "roll_7": 47,
  "roll_30": 43,
  "day_of_week": 2,
  "month": 11,
  "is_weekend": 0,
  "horizon": 30
}
```
`horizon` must be `7`, `30`, or `90`.

Response:
```json
{
  "horizon_days": 30,
  "predictions": [48.2, 51.1, 44.7, "...30 values"],
  "total_units": 1340.5,
  "daily_average": 44.7,
  "peak_day": 12,
  "peak_value": 67.3,
  "summary": "Over 30 days: 1340 total units (avg 44.7/day). Peak on day 12 with 67 units."
}
```

---

## FR6 — Risk Detection

### GET /api/risk/product/{code}  ← use this for existing products
```
GET https://fatimaaa423-inventory-management-system.hf.space/api/risk/product/85123A
```
Response:
```json
{
  "risk_label": "High Risk",
  "risk_level": 2,
  "emoji": "🔴",
  "confidence_pct": 87.3,
  "confidence_low": 4.2,
  "confidence_medium": 8.5,
  "confidence_high": 87.3,
  "explanation": "High Risk (87.3% confidence): no sales in 94 days (stale stock)"
}
```

### POST /api/risk  ← use this for new products not in training data
```
POST https://fatimaaa423-inventory-management-system.hf.space/api/risk
```
Request body:
```json
{
  "avg_qty": 10.0,
  "std_qty": 5.0,
  "total_qty": 500,
  "revenue": 1500.0,
  "txns": 50,
  "days": 365,
  "cv": 0.5,
  "avg_txn_revenue": 30.0,
  "days_since_last_sale": 14
}
```
Returns same response format as above.

---

## FR7 — Recommendations

### GET /api/recommend/both/{code}  ← main endpoint, use this
```
GET https://fatimaaa423-inventory-management-system.hf.space/api/recommend/both/85123A
GET https://fatimaaa423-inventory-management-system.hf.space/api/recommend/both/85123A?top_n=10
```
Response:
```json
{
  "product_code": "85123A",
  "collaborative_filtering": {
    "description": "Products with similar purchase patterns",
    "total": 10,
    "recommendations": [
      { "product": "22423", "similarity_score": 0.843, "confidence_pct": 84.3 },
      { "product": "85099B", "similarity_score": 0.791, "confidence_pct": 79.1 }
    ]
  },
  "association_rules": {
    "description": "Products frequently bought in the same transaction",
    "total": 3,
    "recommendations": [
      { "recommended_product": "22423", "confidence_pct": 72.4, "lift": 8.3, "support": 0.032 }
    ]
  }
}
```

### POST /api/recommend/cf
```
POST https://fatimaaa423-inventory-management-system.hf.space/api/recommend/cf
```
Request body:
```json
{ "product_code": "85123A", "top_n": 10 }
```

### POST /api/recommend/rules
```
POST https://fatimaaa423-inventory-management-system.hf.space/api/recommend/rules
```
Request body:
```json
{ "product_code": "85123A", "top_n": 5 }
```

---

## Website Integration

```javascript
const API = "https://fatimaaa423-inventory-management-system.hf.space";

// FR5 — Forecast 30 days
const forecast = await fetch(`${API}/api/forecast`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    lag_1: 50, lag_7: 45, lag_14: 42, lag_30: 38,
    roll_7: 47, roll_30: 43,
    day_of_week: 2, month: 11, is_weekend: 0,
    horizon: 30
  })
}).then(r => r.json());

// FR6 — Risk for a product
const risk = await fetch(`${API}/api/risk/product/85123A`).then(r => r.json());
console.log(risk.risk_label);      // "High Risk"
console.log(risk.confidence_pct);  // 87.3
console.log(risk.explanation);     // plain English reason

// FR7 — Recommendations
const recs = await fetch(`${API}/api/recommend/both/85123A`).then(r => r.json());
console.log(recs.collaborative_filtering.recommendations);
console.log(recs.association_rules.recommendations);
```
