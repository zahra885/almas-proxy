// ============================================================
// ALMAS EQUITIES — Supabase Proxy Server
// Deploy this to Render.com (free tier) to bypass host allowlist
// ============================================================

const express = require('express');
const fetch   = require('node-fetch');
const app     = express();

const SUPABASE_URL = 'https://dpeosxvvunhzexhrbwqg.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_KEY; // set in Render environment variables

// Allow requests from your Netlify dashboard
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', 'https://almasdepartmentdashboard.netlify.app');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

app.use(express.json());

// ── GET monthly data ───────────────────────────────────────────
app.post('/monthly', async (req, res) => {
  try {
    const { department, month, year } = req.body;
    const tables = {
      client_services: 'cs_monthly',
      compliance:      'compliance_monthly',
      finance:         'finance_monthly',
      sales:           'sales_monthly',
      research:        'research_monthly',
      tech:            'tech_monthly',
    };
    const MONTHS = ['January','February','March','April','May','June',
                    'July','August','September','October','November','December'];

    const table = tables[department];
    if (!table) return res.status(400).json({ error: 'Invalid department' });

    // Fetch current and previous month in parallel
    const monthIdx  = MONTHS.indexOf(month);
    const prevMonth = monthIdx > 0 ? MONTHS[monthIdx - 1] : MONTHS[11];
    const prevYear  = monthIdx > 0 ? year : year - 1;

    const [curRes, prevRes] = await Promise.all([
      fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*&month=eq.${month}&year=eq.${year}`, {
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
      }),
      fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*&month=eq.${prevMonth}&year=eq.${prevYear}`, {
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
      })
    ]);

    const [curData, prevData] = await Promise.all([curRes.json(), prevRes.json()]);
    res.json({ current: curData[0] || null, previous: prevData[0] || null });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET daily data ─────────────────────────────────────────────
app.post('/daily', async (req, res) => {
  try {
    const { department, month, year } = req.body;
    const tables = {
      client_services: 'cs_daily',
      compliance:      'compliance_daily',
      finance:         'finance_daily',
      sales:           'sales_daily',
      research:        'research_daily',
      tech:            'tech_daily',
    };
    const MONTHS = ['January','February','March','April','May','June',
                    'July','August','September','October','November','December'];

    const table = tables[department];
    if (!table) return res.status(400).json({ error: 'Invalid department' });

    const monthIdx   = MONTHS.indexOf(month) + 1;
    const paddedMonth = String(monthIdx).padStart(2, '0');
    const lastDay    = new Date(year, monthIdx, 0).getDate();
    const startDate  = `${year}-${paddedMonth}-01`;
    const endDate    = `${year}-${paddedMonth}-${String(lastDay).padStart(2, '0')}`;

    const r = await fetch(
      `${SUPABASE_URL}/rest/v1/${table}?select=*&id=gte.${startDate}&id=lte.${endDate}&order=id.asc`,
      { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } }
    );
    const data = await r.json();
    res.json({ rows: Array.isArray(data) ? data : [] });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Health check
app.get('/', (req, res) => res.json({ status: 'ok', service: 'Almas Dashboard Proxy' }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Proxy running on port ${PORT}`));
