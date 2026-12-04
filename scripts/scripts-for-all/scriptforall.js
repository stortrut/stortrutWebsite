
console.log("SCRIPT FOR ALL IS RUNNING");

// Read hideDnD setting from the script tag
const currentScript = document.querySelector(
    'script[src="/scripts/scripts-for-all/scriptforall.js"]'
);
const hideDnD = currentScript?.dataset.hideDnd === "true";

// Function that loads scripts in html pages
function loadScript(url) {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = url;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error(`Failed to load script ${url}`));
        document.head.appendChild(script);
    });
}

(async () => {
    try {
        // Add favicon
        const favicon = document.createElement('link');
        favicon.rel = 'icon';
        favicon.type = 'image/png';
        favicon.href = '/images/icons/magpie.png';
        document.head.appendChild(favicon);

        // Load scripts sequentially
        await loadScript('/scripts/scripts-for-all/topbar-inserter.js');
        await loadScript('/scripts/scripts-for-all/link-inserter.js');

        // Insert topbar immediately
        if (typeof insertTopBar === 'function') {
            insertTopBar(hideDnD);
        }

        // Wait until article generation has finished
        await new Promise(resolve => {
            if (document.querySelector('.article-content')?.textContent.trim()) {
                resolve();
            } else {
                document.addEventListener('articleReady', resolve, { once: true });
            }
        });

        // Process mentions
        if (typeof replaceWordsWithLinks === 'function') {
            await replaceWordsWithLinks(document.body);
        }

    } catch (err) {
        console.error("Website initialization failed:", err);
    }
})();
