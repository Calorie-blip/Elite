console.log("includes.js started");

async function loadHTML(id, file) {
    const element = document.getElementById(id);

    if (!element) {
        console.warn("Placeholder not found:", id);
        return;
    }

    try {
        const response = await fetch(file);

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        element.outerHTML = await response.text();

        console.log("Successfully loaded:", file);

    } catch (error) {
        console.error("Failed to load:", file, error);
    }
}

async function loadIncludes() {
    await Promise.all([
        loadHTML("header-placeholder", "header.html"),
        loadHTML("footer-placeholder", "footer.html"),
        loadHTML("contact-placeholder", "contactform.html")
    ]);

    const script = document.createElement("script");
    script.src = "./script.js";
    document.body.appendChild(script);
}

loadIncludes();