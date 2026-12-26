/* =========================================================
   TINY ROUTER (no dependencies)
   "/games/:slug/start" matches "/games/snake/start" and gives { slug: "snake" }
========================================================= */

const routes = [];

export function route(method, pattern, handler) {
    const names = [];
    const source = pattern.replace(/:([a-zA-Z]+)/g, (_, name) => {
        names.push(name);
        return "([^/]+)";
    });

    routes.push({ method, regex: new RegExp(`^${source}$`), names, handler });
}

/* Returns { handler, params } or { allowedMethods } when only the method is wrong, or null */
export function matchRoute(method, path) {
    const allowedMethods = [];

    for (const entry of routes) {
        const match = entry.regex.exec(path);
        if (!match) continue;

        if (entry.method !== method) {
            allowedMethods.push(entry.method);
            continue;
        }

        const params = {};
        entry.names.forEach((name, index) => {
            try {
                params[name] = decodeURIComponent(match[index + 1]);
            } catch (err) {
                params[name] = "";
            }
        });
        return { handler: entry.handler, params };
    }

    return allowedMethods.length ? { allowedMethods } : null;
}
