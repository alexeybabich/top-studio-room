export const GET = () => Response.json({ build: __WORKSHOP_BUILD__ }, { headers: { 'Cache-Control': 'no-store' } });
