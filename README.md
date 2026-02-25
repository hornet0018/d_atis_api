# d-atis-api

ATIS (Airport Terminal Information Service) scraping API built on Cloudflare Workers.

## Live API

The API is deployed at: **https://d-atis-api.kenta-722-768.workers.dev/**

### Quick Test

```bash
# Get ATIS data for Tokyo Haneda (RJTT)
curl https://d-atis-api.kenta-722-768.workers.dev/RJTT

# Get ATIS data for Tokyo Narita (RJAA)
curl https://d-atis-api.kenta-722-768.workers.dev/RJAA

# With debug info
curl https://d-atis-api.kenta-722-768.workers.dev/RJTT?debug=true
```

## Features

- Scrapes ATIS data from atis.guru
- Returns Arrival ATIS, Departure ATIS, METAR, and TAF information
- CORS enabled for web applications
- 5-minute cache for optimal performance
- Supports major Japanese airports

## Supported Airports

| Code | Airport |
|------|---------|
| RJTT | Tokyo Haneda |
| RJAA | Tokyo Narita |
| RJBB | Osaka Kansai |
| RJSS | Sendai |
| RJOO | Osaka Itami |
| RJFF | Fukuoka |
| RJFK | Kagoshima |

## API Endpoints

```
GET /{ICAO_CODE}
GET /atis/{ICAO_CODE}
```

### Query Parameters

| Parameter | Description |
|-----------|-------------|
| `debug=true` | Include debug information in response |

## Example Response

```json
{
  "airport": "RJTT",
  "fetched_at": "2026-02-25T12:33:00.000Z",
  "arrival_atis": {
    "timestamp": "2026-02-25 12:33 UTC",
    "raw": "RJTT ARR ATIS O\n1232Z M1230\n(APCH)ILS Z RWY34L/ILS Z RWY34R..."
  },
  "departure_atis": {
    "timestamp": "2026-02-25 12:07 UTC",
    "raw": "RJTT DEP ATIS N\n1207Z M1200\n(APCH)ILS Z RWY34L/ILS Z RWY34R..."
  },
  "metar": "RJTT 251200Z 01020KT 9999 -RA FEW007 BKN010 07/06 Q1022 NOSIG",
  "taf": "RJTT 251105Z 2512/2618 36024KT 9999 FEW010 BKN015 TEMPO..."
}
```

## Development

### Setup

```bash
# Install dependencies
npm install

# Login to Cloudflare (first time only)
npx wrangler login

# Deploy to Cloudflare
npm run deploy
```

### Local Development

```bash
# Start local development server
npm run dev
```

## License

MIT