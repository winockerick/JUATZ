// Is the website itself running? The hosting company asks this. It leaves the database
// out on purpose: restarting the website cannot repair a database.
export const loader = () => Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
