
//
// Supported formats:
//
// @Jon
// @Jon Smith
// Jon@(Target)
// (Display Name)@(Target)
// Jon@Target
//


// Cache previews so each destination is only fetched once.
const linkPreviewCache = new Map();


// ==========================================================
// Main link replacement
// ==========================================================

async function replaceWordsWithLinks(rootNode = document.body) {

    try {

        const response = await fetch('/articles/pages.json');

        if (!response.ok) {
            throw new Error(`Failed to load pages.json: ${response.status}`);
        }

        const pages = await response.json();

        // ======================================================
        // Build lookup maps
        // ======================================================

        const nameMap = {};
        const shorthandMap = {};

        for (const page of pages) {

            if (page.name) {
                nameMap[page.name.trim().toLowerCase()] = page.url;
            }

            if (Array.isArray(page.shorthands)) {
                for (const sh of page.shorthands) {
                    if (sh) {
                        shorthandMap[sh.trim().toLowerCase()] = page.url;
                    }
                }
            }
        }


        // ======================================================
        // Normalize target
        // ======================================================

        function normalizeTarget(target) {
            return target
                .trim()
                .toLowerCase()
                .replace(/[.,!?;:]+$/, '');
        }


        // ======================================================
        // Find URL
        // ======================================================

        function findPageUrl(target) {

            if (!target) return null;

            target = normalizeTarget(target);

            let url = nameMap[target];

            if (url) return url;

            if (target.endsWith('s')) {
                url = nameMap[target.slice(0, -1)];

                if (url) return url;
            }

            return shorthandMap[target] || null;
        }


        // ======================================================
        // Escape HTML
        // ======================================================

        function escapeHtml(value) {
            return value
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#039;');
        }


        // ======================================================
        // Escape regex characters
        // ======================================================

        function escapeRegex(value) {
            return value.replace(
                /[.*+?^${}()|[\]\\]/g,
                '\\$&'
            );
        }


        // ======================================================
        // Regex character definitions
        // ======================================================

        const nameChars = String.raw`\p{L}\p{N}_'’\-`;
        const nameToken = `[${nameChars}]+`;


        // ======================================================
        // Get full names, longest first
        // ======================================================

        const fullNames = Object.keys(nameMap)
            .filter(name => name.includes(' '))
            .sort((a, b) => b.length - a.length);

        const fullNamePattern = fullNames
            .map(escapeRegex)
            .join('|');


        // ======================================================
        // Process text nodes
        // ======================================================

        const walker = document.createTreeWalker(
            rootNode,
            NodeFilter.SHOW_TEXT
        );

        const nodes = [];

        while (walker.nextNode()) {
            nodes.push(walker.currentNode);
        }


        nodes.forEach(node => {

            const text = node.textContent;

            if (!text.includes('@')) return;

            let result = text;


            // (Display Name)@(Target)

            result = result.replace(
                /\(([^()\n]+)\)@\(([^()\n]+)\)/gu,
                (match, display, target) => {

                    const url = findPageUrl(target);

                    if (!url) return match;

                    return `<a href="${escapeHtml(url)}">${escapeHtml(display)}</a>`;
                }
            );


            // Name@(Target)

            result = result.replace(
                new RegExp(
                    `(${nameToken})@\\(([^()\\n]+)\\)`,
                    'gu'
                ),
                (match, display, target) => {

                    const url = findPageUrl(target);

                    if (!url) return match;

                    return `<a href="${escapeHtml(url)}">${escapeHtml(display)}</a>`;
                }
            );


            // Name@Target

            result = result.replace(
                new RegExp(
                    `(${nameToken})@(${nameToken})`,
                    'gu'
                ),
                (match, display, target) => {

                    const url = findPageUrl(target);

                    if (!url) return match;

                    return `<a href="${escapeHtml(url)}">${escapeHtml(display)}</a>`;
                }
            );


            // @Full Name OR @Shorthand

            const mentionRegex = fullNamePattern
                ? new RegExp(
                    `@(${fullNamePattern}|${nameToken})(?=\\s|[.,!?;:]|$)`,
                    'giu'
                )
                : new RegExp(
                    `@(${nameToken})(?=\\s|[.,!?;:]|$)`,
                    'gu'
                );

            result = result.replace(
                mentionRegex,
                (match, target) => {

                    const url = findPageUrl(target);

                    if (!url) return match;

                    return `<a href="${escapeHtml(url)}">${escapeHtml(target)}</a>`;
                }
            );


            // Replace text node

            if (result !== text) {

                const span = document.createElement('span');

                span.innerHTML = result;

                node.parentNode.replaceChild(span, node);
            }

        });


        // ======================================================
        // Extract first two sentences from text
        // ======================================================

     function extractSentences(text) {

    // Remove [h1] and the title on the following line.
    text = text.replace(
        /^\s*\[h1\]\s*\r?\n[^\r\n]*(?:\r?\n|$)/i,
        ''
    );

    // Find the next section marker BEFORE removing formatting.
    const nextSection = text.search(
        /^[ \t]*\[(?:h[1-6]|quote|blockquote|list|table)\][^\r\n]*(?:\r?\n|$)/im
    );

    // Keep only the text before that section.
    if (nextSection !== -1) {
        text = text.slice(0, nextSection);
    }

    // Clean up the remaining text.
    text = text

        // (Display Name)@(Target) becomes Display Name.
        .replace(
            /\(([^()]*)\)@\(([^()]*)\)/g,
            '$1'
        )

        // word@(word2) becomes word.
        .replace(
            /([\p{L}\p{N}_'’\-]+)@\(([^()]+)\)/gu,
            '$1'
        )

        // Remove HTML tags.
        .replace(/<[^>]*>/g, ' ')

        // Remove remaining formatting markers.
        .replace(/\[\/?[a-zA-Z][^\]]*\]/g, ' ')

        // Remove remaining @mention markers.
        .replace(/@(?=[\p{L}\p{N}_])/gu, '')

        // Remove Markdown formatting.
        .replace(/^[ \t]*#{1,6}\s*/gm, '')
        .replace(/^[ \t]*>\s*/gm, '')
        .replace(/^[ \t]*[-*+]\s+/gm, '')

        // Remove table formatting.
        .replace(/^\s*\|?[-:| ]+\|?\s*$/gm, '')
        .replace(/\|/g, ' ')

        // Normalize whitespace.
        .replace(/\s+/g, ' ')
        .trim();

    if (!text) {
        return 'No preview available';
    }

    // Extract a maximum of two sentences.
    if (typeof Intl.Segmenter !== 'undefined') {

        const segmenter = new Intl.Segmenter(undefined, {
            granularity: 'sentence'
        });

        const sentences = Array.from(segmenter.segment(text))
            .map(item => item.segment.trim())
            .filter(Boolean);

        return sentences.slice(0, 2).join(' ');
    }

    // Fallback for browsers without Intl.Segmenter.
    const sentences = text.match(
        /[^.!?]+[.!?]+["'’”)]*|[^.!?]+$/gu
    ) || [];

    return sentences.slice(0, 2).join(' ').trim();
}



        // ======================================================
        // Fetch the actual article text
        // ======================================================

        async function getArticlePreview(url) {

            const absoluteUrl = new URL(url, window.location.href).href;

            if (linkPreviewCache.has(absoluteUrl)) {
                return linkPreviewCache.get(absoluteUrl);
            }

            const previewPromise = (async () => {

                // Fetch destination HTML.

                const pageResponse = await fetch(absoluteUrl);

                if (!pageResponse.ok) {
                    throw new Error(
                        `Failed to load destination page: ${pageResponse.status}`
                    );
                }

                const html = await pageResponse.text();

                const parser = new DOMParser();

                const doc = parser.parseFromString(
                    html,
                    'text/html'
                );


                // Find the readFile("...") call.

                const scripts = Array.from(
                    doc.querySelectorAll('script:not([src])')
                );

                let textFilePath = null;

                for (const script of scripts) {

                    const match = script.textContent.match(
                        /readFile\s*\(\s*(['"])(.*?)\1\s*\)/
                    );

                    if (match) {
                        textFilePath = match[2];
                        break;
                    }
                }


                if (textFilePath) {

                    const textFileUrl = new URL(
                        textFilePath,
                        absoluteUrl
                    ).href;

                    const textResponse = await fetch(textFileUrl);

                    if (!textResponse.ok) {
                        throw new Error(
                            `Failed to load article text: ${textResponse.status}`
                        );
                    }

                    const articleText = await textResponse.text();

                    return extractSentences(articleText);
                }


                // Fallback: use article text if it exists in HTML.

                const article = doc.querySelector(
                    '.article-content .container, .article-content'
                );

                if (article) {
                    return extractSentences(
                        article.textContent
                    );
                }


                // Final fallback: meta description.

                const metaDescription = doc.querySelector(
                    'meta[name="description"]'
                );

                if (metaDescription) {
                    return extractSentences(
                        metaDescription.getAttribute('content') || ''
                    );
                }

                return 'No preview available';

            })();

            linkPreviewCache.set(absoluteUrl, previewPromise);

            try {
                return await previewPromise;
            } catch (error) {
                linkPreviewCache.delete(absoluteUrl);
                throw error;
            }
        }


        // ======================================================
        // Tooltip system
        // ======================================================

        function showTooltip(link, preview) {

            let tooltip = document.getElementById(
                'link-preview-tooltip'
            );

            if (!tooltip) {

                tooltip = document.createElement('div');

                tooltip.id = 'link-preview-tooltip';

                Object.assign(tooltip.style, {
                    position: 'absolute',
                    padding: '8px 12px',
                    background: 'rgba(0,0,0,0.94)',
                    color: '#fff',
                    borderRadius: '4px',
                    pointerEvents: 'none',
                    transition: 'opacity 0.2s ease',
                    opacity: '0',
                    maxWidth: '300px',
                    whiteSpace: 'normal',
                    zIndex: '9999'
                });

                document.body.appendChild(tooltip);
            }

            tooltip.textContent = preview;

            const rect = link.getBoundingClientRect();

            let left = rect.left + window.scrollX;
            const top = rect.bottom + window.scrollY + 8;

            const padding = 10;
            const tooltipWidth = 300;

            const viewportWidth =
                document.documentElement.clientWidth;

            if (left + tooltipWidth + padding > viewportWidth) {
                left = viewportWidth - tooltipWidth - padding;
            }

            if (left < padding) {
                left = padding;
            }

            tooltip.style.left = `${left}px`;
            tooltip.style.top = `${top}px`;
            tooltip.style.opacity = '1';
        }


        function hideTooltip() {

            const tooltip = document.getElementById(
                'link-preview-tooltip'
            );

            if (tooltip) {
                tooltip.style.opacity = '0';
            }
        }


        // ======================================================
        // Tooltip handlers
        // ======================================================

        rootNode.querySelectorAll('a').forEach(link => {

            if (link.closest('#toc-sidebar')) {
                return;
            }

            // Avoid adding duplicate handlers.

            if (link.dataset.tooltipInitialized === 'true') {
                return;
            }

            link.dataset.tooltipInitialized = 'true';

            link.addEventListener('mouseenter', async () => {

                try {

                    const preview = await getArticlePreview(link.href);

                    // Don't show an old tooltip if the pointer
                    // has already moved to another link.
                    if (!link.matches(':hover')) {
                        return;
                    }

                    showTooltip(link, preview);

                } catch (error) {

                    console.error(
                        'Failed to load link preview:',
                        error
                    );

                    if (link.matches(':hover')) {
                        showTooltip(
                            link,
                            'Preview unavailable'
                        );
                    }
                }
            });

            link.addEventListener(
                'mouseleave',
                hideTooltip
            );

        });

    } catch (err) {

        console.error(
            'Error processing links:',
            err
        );

        throw err;
    }
}


// ==========================================================
// Template processing
// ==========================================================

async function processEventDataTemplate() {

    const template = document.getElementById('eventData');

    if (!template) return;

    const fragment = template.content.cloneNode(true);

    await replaceWordsWithLinks(fragment);

    const timeline = document.getElementById('timeline');

    if (timeline) {
        timeline.appendChild(fragment);
    }
}


// ==========================================================
// Optional automatic processing
// ==========================================================

// window.addEventListener('DOMContentLoaded', () => {
//     processEventDataTemplate();
// });
