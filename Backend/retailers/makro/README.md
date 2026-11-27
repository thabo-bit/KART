# KART - Makro Integration

This module prepares Makro product data for KART.

## Supported feed formats
- CSV
- JSON

## Expected fields

| Field | Required |
|---|---|
| product_name (or name) | Yes |
| price (or current_price) | Yes |
| sku | No |
| previous_price (or old_price) | No |
| category | No |
| product_url (or url) | No |
| image_url | No |
| stock_status | No |

Prices are interpreted as South African Rand (ZAR).

## Important
Only import product information from a feed, API, or data source
you are authorised to use. This module does not scrape Makro's website.

## Next step
Connect the normalised records to KART's Django database models.
