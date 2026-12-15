export const prerender = true;
export const GET = () => Response.json({ build: __WORKSHOP_BUILD__ });
