export default {
    async fetch(request) {
        try {
            const url = new URL(request.url);
            const path = url.searchParams.get("path");

            url.searchParams.delete("path");

            const target = new URL(
                "/api/" + path,
                process.env.BACKEND_URL
            );

            target.search = url.search;

            const headers = new Headers(request.headers);
            headers.delete("host");
            headers.delete("content-length");

            const response = await fetch(target, {
                method: request.method,
                headers,
                body: ["GET", "HEAD"].includes(request.method)
                    ? undefined
                    : await request.arrayBuffer(),
                redirect: "manual"
            });

            return response;
        } catch (error) {
            return Response.json(
                { message: "Backend unavailable" },
                { status: 502 }
            );
        }
    }
};
