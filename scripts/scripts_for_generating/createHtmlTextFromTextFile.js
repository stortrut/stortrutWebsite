const articleHolder = document.createElement('div');
const textHolder = document.createElement('div');


// ==========================================================
// READ FILE
// ==========================================================

async function readFile(filePath) {

    articleHolder.classList.add('article-content');
    document.body.appendChild(articleHolder);

    textHolder.classList.add('container');
    articleHolder.appendChild(textHolder);


    const response = await fetch(filePath);

    if (!response.ok) {
        throw new Error(`Failed to load ${filePath}: ${response.status}`);
    }

    const text = await response.text();
    const lines = text.split(/\r?\n/);


    // ======================================================
    // State
    // ======================================================

    let shouldBeH1 = false;
    let shouldBeH2 = false;
    let shouldBeH3 = false;

    let insideQuote = false;
    let quoteLines = [];

    let insideList = false;
    let listItems = [];

    let insideTable = false;
    let tableItems = [];
    let tableIsInsideDnd = false;

    let insideDndEntry = false;
    let dndEntryType = null;
    let dndEntryLines = [];


    // ======================================================
    // Process lines
    // ======================================================

    for (const line of lines) {

        const trimmedLine = line.trim();


        // --------------------------------------------------
        // SPELL / MAGIC ITEM START
        // --------------------------------------------------

        if (!insideDndEntry && trimmedLine === "[spell]") {

            insideDndEntry = true;
            dndEntryType = "spell";
            dndEntryLines = [];

            continue;
        }

        if (!insideDndEntry && trimmedLine === "[magicItem]") {

            insideDndEntry = true;
            dndEntryType = "magicItem";
            dndEntryLines = [];

            continue;
        }


        // --------------------------------------------------
        // SPELL / MAGIC ITEM CONTENT
        // --------------------------------------------------

        if (insideDndEntry) {

            dndEntryLines.push(line);

            if (
                (dndEntryType === "spell" && trimmedLine === "[end_spell]") ||
                (dndEntryType === "magicItem" && trimmedLine === "[end_magicItem]")
            ) {

                dndEntryLines.pop();

                createAndAddDndEntry(dndEntryType, dndEntryLines);

                insideDndEntry = false;
                dndEntryType = null;
                dndEntryLines = [];
            }

            continue;
        }


        // --------------------------------------------------
        // TABLE START
        // --------------------------------------------------

        if (trimmedLine === "[table]") {

            insideTable = true;
            tableItems = [];
            tableIsInsideDnd = false;

            continue;
        }


        // --------------------------------------------------
        // TABLE END
        // --------------------------------------------------

        if (trimmedLine === "[end_table]") {

            if (insideTable) {

                createAndAddTableElement(tableItems);

                insideTable = false;
                tableItems = [];
                tableIsInsideDnd = false;
            }

            continue;
        }


        // --------------------------------------------------
        // TABLE CONTENT
        // --------------------------------------------------

        if (insideTable) {

            if (trimmedLine !== "") {
                tableItems.push(line);
            }

            continue;
        }


        // --------------------------------------------------
        // LIST START
        // --------------------------------------------------

        if (trimmedLine === "[list]") {

            insideList = true;
            listItems = [];

            continue;
        }


        // --------------------------------------------------
        // LIST END
        // --------------------------------------------------

        if (trimmedLine === "[end_list]") {

            if (insideList) {

                createAndAddListElement(listItems);

                insideList = false;
                listItems = [];
            }

            continue;
        }


        // --------------------------------------------------
        // LIST CONTENT
        // --------------------------------------------------

        if (insideList) {

            if (trimmedLine !== "") {
                listItems.push(line);
            }

            continue;
        }


        // --------------------------------------------------
        // QUOTE START
        // --------------------------------------------------

        if (trimmedLine === "[quote]") {

            insideQuote = true;
            quoteLines = [];

            continue;
        }


        // --------------------------------------------------
        // QUOTE END
        // --------------------------------------------------

        if (trimmedLine === "[end_quote]") {

            if (insideQuote) {

                createAndAddQuoteElement(quoteLines);

                insideQuote = false;
                quoteLines = [];
            }

            continue;
        }


        // --------------------------------------------------
        // QUOTE CONTENT
        // --------------------------------------------------

        if (insideQuote) {

            quoteLines.push(line);

            continue;
        }


        // --------------------------------------------------
        // HEADINGS
        // --------------------------------------------------

        if (trimmedLine === "[h1]") {
            shouldBeH1 = true;
            continue;
        }

        if (trimmedLine === "[h2]") {
            shouldBeH2 = true;
            continue;
        }

        if (trimmedLine === "[h3]") {
            shouldBeH3 = true;
            continue;
        }


        // --------------------------------------------------
        // CREATE ELEMENT
        // --------------------------------------------------

        if (shouldBeH1) {

            createAndAddH1Element(line);
            shouldBeH1 = false;

        } else if (shouldBeH2) {

            createAndAddH2Element(line);
            shouldBeH2 = false;

        } else if (shouldBeH3) {

            createAndAddH3Element(line);
            shouldBeH3 = false;

        } else {

            createAndAddTextElement(line);
        }
    }


    // ======================================================
    // Finish unclosed D&D entry
    // ======================================================

    if (insideDndEntry && dndEntryLines.length > 0) {

        console.warn(`Missing closing tag for ${dndEntryType}`);

        createAndAddDndEntry(dndEntryType, dndEntryLines);
    }


    // ======================================================
    // Article ready
    // ======================================================

    document.dispatchEvent(new Event('articleReady'));
}



// ==========================================================
// TEXT FORMATTING
// ==========================================================

function formatText(text) {

    const fragment = document.createDocumentFragment();

    const regex = /\*\*(.+?)\*\*/g;

    let lastIndex = 0;
    let match;


    while ((match = regex.exec(text)) !== null) {

        fragment.appendChild(
            document.createTextNode(text.slice(lastIndex, match.index))
        );

        const bold = document.createElement("strong");

        bold.textContent = match[1];

        fragment.appendChild(bold);

        lastIndex = regex.lastIndex;
    }


    fragment.appendChild(
        document.createTextNode(text.slice(lastIndex))
    );


    return fragment;
}



// ==========================================================
// NORMAL TEXT
// ==========================================================

function createAndAddTextElement(text) {

    const element = document.createElement("p");

    element.appendChild(formatText(text));

    textHolder.appendChild(element);
}



// ==========================================================
// H1
// ==========================================================

function createAndAddH1Element(text) {

    const element = document.createElement("h1");

    element.classList.add("title");

    element.appendChild(formatText(text));

    textHolder.appendChild(element);
}



// ==========================================================
// H2
// ==========================================================

function createAndAddH2Element(text) {

    const element = document.createElement("h2");

    element.appendChild(formatText(text));

    textHolder.appendChild(element);
}



// ==========================================================
// H3
// ==========================================================

function createAndAddH3Element(text) {

    const element = document.createElement("h3");

    element.appendChild(formatText(text));

    textHolder.appendChild(element);
}



// ==========================================================
// SPELLS AND MAGIC ITEMS
// ==========================================================

function createAndAddDndEntry(type, lines) {

    lines = [...lines];


    while (lines.length > 0 && lines[0].trim() === "") {
        lines.shift();
    }

    while (lines.length > 0 && lines[lines.length - 1].trim() === "") {
        lines.pop();
    }

    if (lines.length === 0) return;


    // ------------------------------------------------------
    // Title
    // ------------------------------------------------------

    const title = lines.shift().trim();


    // ------------------------------------------------------
    // Create card
    // ------------------------------------------------------

    const card = document.createElement("div");

    card.classList.add("dnd-entry");

    if (type === "spell") {
        card.classList.add("dnd-spell-card");
    } else {
        card.classList.add("dnd-magic-item-card");
    }


    // ------------------------------------------------------
    // Header
    // ------------------------------------------------------

    const header = document.createElement("div");

    header.classList.add("dnd-entry-header");


    const heading = document.createElement("h2");

    heading.classList.add("dnd-entry-title");

    heading.appendChild(formatText(title));

    header.appendChild(heading);


    const typeLabel = document.createElement("div");

    typeLabel.classList.add("dnd-entry-type");

    typeLabel.textContent = type === "spell"
        ? "SPELL"
        : "MAGIC ITEM";

    header.appendChild(typeLabel);

    card.appendChild(header);


    // ------------------------------------------------------
    // Separate metadata and description
    // ------------------------------------------------------

    const metadata = [];
    const description = [];

    let readingMetadata = true;


    for (const line of lines) {

        if (readingMetadata && line.trim() === "") {
            readingMetadata = false;
            continue;
        }

        if (
            readingMetadata &&
            line.includes(":") &&
            line.trim() !== "[table]"
        ) {

            const separator = line.indexOf(":");

            metadata.push({
                label: line.slice(0, separator).trim(),
                value: line.slice(separator + 1).trim()
            });

        } else {

            readingMetadata = false;
            description.push(line);
        }
    }


    // ------------------------------------------------------
    // Metadata
    // ------------------------------------------------------

    if (metadata.length > 0) {

        const metadataContainer = document.createElement("div");

        metadataContainer.classList.add("dnd-entry-metadata");


        for (const item of metadata) {

            const metadataItem = document.createElement("div");

            metadataItem.classList.add("dnd-metadata-item");


            const label = document.createElement("span");

            label.classList.add("dnd-metadata-label");
            label.appendChild(formatText(item.label));


            const value = document.createElement("span");

            value.classList.add("dnd-metadata-value");
            value.appendChild(formatText(item.value));


            metadataItem.appendChild(label);
            metadataItem.appendChild(value);

            metadataContainer.appendChild(metadataItem);
        }


        card.appendChild(metadataContainer);
    }


    // ------------------------------------------------------
    // Description and embedded tables
    // ------------------------------------------------------

    if (description.length > 0) {

        const descriptionContainer = document.createElement("div");

        descriptionContainer.classList.add("dnd-entry-description");


        let paragraphLines = [];
        let insideTable = false;
        let tableLines = [];


        function addParagraph() {

            if (paragraphLines.length === 0) return;

            const paragraph = document.createElement("p");

            paragraph.appendChild(
                formatText(paragraphLines.join(" "))
            );

            descriptionContainer.appendChild(paragraph);

            paragraphLines = [];
        }


        for (const line of description) {

            const trimmedLine = line.trim();


            // Start an embedded table.
            if (trimmedLine === "[table]") {

                addParagraph();

                insideTable = true;
                tableLines = [];

                continue;
            }


            // End an embedded table.
            if (trimmedLine === "[end_table]") {

                if (insideTable) {

                    const table = createTableElement(tableLines);

                    descriptionContainer.appendChild(table);

                    insideTable = false;
                    tableLines = [];
                }

                continue;
            }


            // Collect table rows.
            if (insideTable) {

                if (trimmedLine !== "") {
                    tableLines.push(line);
                }

                continue;
            }


            // Normal description text.
            if (trimmedLine === "") {

                addParagraph();

            } else {

                paragraphLines.push(trimmedLine);
            }
        }


        addParagraph();


        // Handle a table without a closing tag.
        if (insideTable && tableLines.length > 0) {

            console.warn("Missing [end_table] tag inside D&D entry");

            descriptionContainer.appendChild(
                createTableElement(tableLines)
            );
        }


        card.appendChild(descriptionContainer);
    }


    textHolder.appendChild(card);
}



// ==========================================================
// QUOTES
// ==========================================================

function createAndAddQuoteElement(lines) {

    lines = [...lines];


    while (lines.length > 0 && lines[0].trim() === "") {
        lines.shift();
    }

    while (lines.length > 0 && lines[lines.length - 1].trim() === "") {
        lines.pop();
    }


    let author = "";


    if (lines.length > 0) {

        const lastLine = lines[lines.length - 1].trim();

        if (lastLine.startsWith("-")) {

            author = lastLine.substring(1).trim();

            lines.pop();
        }
    }


    const quote = document.createElement("blockquote");

    quote.classList.add("custom-quote");


    const quoteText = document.createElement("div");

    quoteText.classList.add("quote-text");


    for (let i = 0; i < lines.length; i++) {

        quoteText.appendChild(formatText(lines[i]));

        if (i < lines.length - 1) {
            quoteText.appendChild(document.createElement("br"));
        }
    }


    quote.appendChild(quoteText);


    if (author !== "") {

        const quoteAuthor = document.createElement("div");

        quoteAuthor.classList.add("quote-author");

        quoteAuthor.appendChild(formatText("— " + author));

        quote.appendChild(quoteAuthor);
    }


    textHolder.appendChild(quote);
}



// ==========================================================
// LISTS
// ==========================================================

function createAndAddListElement(items) {

    const list = document.createElement("ul");

    list.classList.add("custom-list");


    for (const item of items) {

        const listItem = document.createElement("li");

        listItem.appendChild(formatText(item));

        list.appendChild(listItem);
    }


    textHolder.appendChild(list);
}



// ==========================================================
// TABLES
// ==========================================================

// Creates a table element without automatically adding it to textHolder.
// This allows tables to be placed inside spell and magic-item cards.

function createTableElement(items) {

    const table = document.createElement("table");

    table.classList.add("custom-table");


    for (const line of items) {

        const row = document.createElement("tr");

        const cells = line.match(/\[([^\]]*)\]/g) || [];


        for (const cellText of cells) {

            const cell = document.createElement("td");

            cell.appendChild(
                formatText(cellText.slice(1, -1))
            );

            row.appendChild(cell);
        }


        table.appendChild(row);
    }


    return table;
}


// Creates a normal article table.

function createAndAddTableElement(items) {

    textHolder.appendChild(
        createTableElement(items)
    );
}