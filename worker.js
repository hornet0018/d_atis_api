/**
 * Cloudflare Worker for scraping ATIS information from atis.guru
 * Deploy with: wrangler deploy
 */

const ALLOWED_AIRPORTS = ['RJTT', 'RJAA', 'RJBB', 'RJSS', 'RJOO', 'RJFF', 'RJFK'];

export default {
  async fetch(request, env, ctx) {
    // CORS headers
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
      'Access-Control-Max-Age': '86400',
    };

    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: corsHeaders,
      });
    }

    try {
      const url = new URL(request.url);
      const pathParts = url.pathname.split('/').filter(Boolean);

      // Extract airport code from path (e.g., /atis/RJTT or /RJTT)
      let airportCode = null;
      if (pathParts[0] === 'atis' && pathParts[1]) {
        airportCode = pathParts[1].toUpperCase();
      } else if (pathParts[0]) {
        airportCode = pathParts[0].toUpperCase();
      }

      if (!airportCode) {
        return jsonResponse({
          error: 'Airport code is required. Usage: /atis/{ICAO_CODE} or /{ICAO_CODE}',
          example: '/atis/RJTT or /RJTT'
        }, 400, corsHeaders);
      }

      if (!ALLOWED_AIRPORTS.includes(airportCode)) {
        return jsonResponse({
          error: 'Airport not supported',
          airport: airportCode,
          supported_airports: ALLOWED_AIRPORTS
        }, 400, corsHeaders);
      }

      // Fetch ATIS data
      const atisUrl = `https://atis.guru/atis/${airportCode}`;
      const response = await fetch(atisUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; ATIS-Scraper/1.0)',
        },
      });

      if (!response.ok) {
        return jsonResponse({
          error: 'Failed to fetch ATIS data',
          status: response.status
        }, 502, corsHeaders);
      }

      const html = await response.text();
      const debug = url.searchParams.get('debug') === 'true';
      const data = parseAtisData(html, airportCode, debug);

      // Cache for 5 minutes
      return jsonResponse(data, 200, {
        ...corsHeaders,
        'Cache-Control': 'public, max-age=300',
      });

    } catch (error) {
      return jsonResponse({
        error: 'Internal server error',
        message: error.message
      }, 500, corsHeaders);
    }
  },
};

function parseAtisData(html, airportCode, debug = false) {
  const result = {
    airport: airportCode,
    fetched_at: new Date().toISOString(),
    arrival_atis: null,
    departure_atis: null,
    metar: null,
    taf: null,
  };

  // Debug info - only include when debug=true
  if (debug) {
    result._debug = {
      html_length: html.length,
      contains_arrival: html.includes('Arrival ATIS'),
      contains_departure: html.includes('Departure ATIS'),
      contains_metar: html.includes('METAR'),
      contains_taf: html.includes('TAF'),
      contains_no_atis: html.includes('No ATIS available'),
      metar_match_result: null,
      taf_match_result: null,
    };
  }

  // Helper function to decode HTML entities
  function decodeHtmlEntities(text) {
    return text
      .replace(/&#xA;/g, '\n')
      .replace(/&#xD;/g, '\r')
      .replace(/&#x9;/g, '\t')
      .replace(/&#10;/g, '\n')
      .replace(/&#13;/g, '\r')
      .replace(/&#9;/g, '\t')
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');
  }

  // Note: HTML may contain both "No ATIS available" (prerendered) and actual data
  // We try to parse actual data first, only return early if truly no data

  // Parse METAR
  const metarMatch = html.match(/<h5[^>]*>\s*METAR\s*<\/h5>\s*<div class="atis">([^<]+)<\/div>/i);
  if (debug) {
    result._debug.metar_match_result = metarMatch ? 'MATCHED' : 'NO_MATCH';
  }
  if (metarMatch) {
    let metarText = metarMatch[1].trim();
    metarText = decodeHtmlEntities(metarText).replace(/\s+/g, ' ').trim();
    metarText = metarText.replace(/^METAR\s+/, '');
    result.metar = metarText;
  }

  // Parse TAF
  const tafMatch = html.match(/<h5[^>]*>\s*TAF\s*<\/h5>\s*<div class="atis">([\s\S]*?)<\/div>/i);
  if (debug) {
    result._debug.taf_match_result = tafMatch ? 'MATCHED' : 'NO_MATCH';
  }
  if (tafMatch) {
    let tafText = tafMatch[1].trim();
    tafText = decodeHtmlEntities(tafText);
    tafText = tafText.replace(/\s+/g, ' ').trim();
    tafText = tafText.replace(/^TAF\s+/, '');
    result.taf = tafText;
  }

  // Parse Arrival ATIS
  const arrivalMatch = html.match(/Arrival ATIS[\s\S]*?<h6[^>]*>([^<]+)<\/h6>[\s\S]*?<div class="atis">([\s\S]*?)<\/div>/i);
  if (arrivalMatch) {
    let rawText = arrivalMatch[2];
    rawText = rawText.replace(/<[^>]+>/g, '');
    rawText = decodeHtmlEntities(rawText);
    result.arrival_atis = {
      timestamp: arrivalMatch[1].trim(),
      raw: rawText.trim(),
    };
  }

  // Parse Departure ATIS
  const departureMatch = html.match(/Departure ATIS[\s\S]*?<h6[^>]*>([^<]+)<\/h6>[\s\S]*?<div class="atis">([\s\S]*?)<\/div>/i);
  if (departureMatch) {
    let rawText = departureMatch[2];
    rawText = rawText.replace(/<[^>]+>/g, '');
    rawText = decodeHtmlEntities(rawText);
    result.departure_atis = {
      timestamp: departureMatch[1].trim(),
      raw: rawText.trim(),
    };
  }

  return result;
}

function jsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
  });
}
