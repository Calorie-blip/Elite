// DOM initialization helper

function onReady(callback) {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", callback, { once: true });
  } else {
    callback();
  }
}


// Display hidden sections

function openPanel(targetIndex) {
  const targetPanel = document.querySelector(
    `.Hidden[data-index="${targetIndex}"]`
  );

  if (!targetPanel) return;

  document.querySelectorAll(
    `[data-index="${targetIndex}"]:not(.Hidden)`
  ).forEach(match => {
    match.classList.add('active');
  });

  targetPanel.classList.add('active');

  targetPanel.scrollIntoView({
    behavior: 'smooth',
    block: 'start'
  });
}


// Handle clicks on navigation triggers
// Event delegation also supports dynamically generated product cards.

document.addEventListener('click', (e) => {
  const trigger = e.target.closest('[data-index]:not(.Hidden)');

  if (!trigger) return;

  const targetIndex = trigger.dataset.index;

  const targetPanel = document.querySelector(
    `.Hidden[data-index="${targetIndex}"]`
  );

  // Service links carry both the section and the plan to the home page.
  if (trigger.dataset.setPlan) {
    if (!targetPanel || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    selectServicePlan(trigger.dataset.setPlan);
  }

  e.preventDefault();

  if (targetPanel) {
    openPanel(targetIndex);
  } else {
    window.location.href = `index.html?panel=${targetIndex}`;
  }
});


// Dropdown menu function

function setupDropdownMenus() {
  const supportsHover = window.matchMedia('(hover: hover)').matches;

  document.querySelectorAll('.dropdown, .NestedDropdown').forEach(dropdown => {
    const isNested = dropdown.classList.contains('NestedDropdown');

    const btn = dropdown.querySelector(
      isNested ? '.Nesteddrop-btn' : '.drop-btn'
    );

    if (isNested) {
      dropdown.classList.remove('force-close');
    }

    // Desktop hover

    if (supportsHover && !isNested) {
      dropdown.addEventListener('mouseenter', () => {
        dropdown.classList.add('open');
      });

      dropdown.addEventListener('mouseleave', () => {
        dropdown.classList.remove('open');
      });
    }

    // Click / tap

    if (btn) {
      btn.addEventListener('pointerup', (e) => {
        if (!isNested && e.pointerType === 'mouse' && supportsHover) {
          return;
        }

        e.preventDefault();
        e.stopPropagation();

        if (!isNested) {
          document.querySelectorAll('.dropdown.open').forEach(other => {
            if (other !== dropdown) {
              other.classList.remove('open');
            }
          });
        }

        dropdown.classList.toggle('open');
      });

      btn.addEventListener('click', (e) => {
        if (isNested || window.innerWidth <= 900 || !supportsHover) {
          e.preventDefault();
          e.stopPropagation();
        }
      });
    }

    // Close dropdown when a link is pressed

    const menuSelector = isNested
      ? '.NestedDropdown-menu a'
      : '.dropdown-menu > a';

    dropdown.querySelectorAll(menuSelector).forEach(link => {
      link.addEventListener('click', () => {
        dropdown.classList.remove('open');
        if (isNested) dropdown.closest('.dropdown')?.classList.remove('open');

        const header = link.closest('header');
        header?.classList.remove('menu-open');
        header?.querySelector('.hamburger-btn')?.setAttribute('aria-expanded', 'false');
      });
    });
  });
}

onReady(setupDropdownMenus);


// Both enquiry forms use the same contact fields and EmailJS template.
function bindContactSubmission(form, getDetails, onSuccess) {
  const send = form.querySelector('[type="submit"]');
  const error = form.querySelector('[role="alert"]');
  const back = form.querySelector('[data-back]');
  const dialog = form.closest('dialog');
  const close = dialog?.querySelector('.enquiry-close');
  const sendLabel = send.textContent;

  function setSending(busy) {
    send.disabled = busy;
    send.textContent = busy ? 'Skickar…' : sendLabel;
    if (back) back.disabled = busy;
    if (close) close.disabled = busy;
    form.setAttribute('aria-busy', String(busy));
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (send.disabled) return;
    const details = getDetails();
    if (!details) return;

    const values = new FormData(form);
    const field = key => values.get(key).trim();
    if (!field('user_name')) {
      error.textContent = 'Ange ditt namn.';
      error.hidden = false;
      form.elements.namedItem('user_name').focus();
      return;
    }

    const address = field('address') || 'Ej angivet';
    const payload = {
      service_id: "service_4c2frgj",
      template_id: "template_q9wyx6g",
      user_id: "hu0Bgmj0N6Ebvuo6C",
      template_params: {
        ...details,
        user_name: field('user_name'),
        user_email: field('user_email'),
        user_phone: field('user_phone') || 'Ej angivet',
        address,
        postal_code: address, // Keep older EmailJS templates working.
        message: field('message') || 'Inget meddelande bifogat.'
      }
    };

    error.hidden = true;
    setSending(true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      if (!response.ok) throw new Error('EmailJS HTTP ' + response.status);
    } catch (err) {
      console.error('Kunde inte skicka förfrågan.', err);
      error.textContent = err.name === 'AbortError'
        ? 'Vi kunde inte bekräfta att din förfrågan kom fram. Kontakta oss på order@elitepoolochspa.se.'
        : 'Det gick inte att skicka förfrågan. Försök igen eller mejla oss på order@elitepoolochspa.se.';
      error.hidden = false;
      error.scrollIntoView({ block: 'nearest' });
      return;
    } finally {
      clearTimeout(timeout);
      setSending(false);
    }
    onSuccess();
  });
}

// Contact form. Only the chosen category contributes answers to the email.
onReady(() => {
  const section = document.querySelector('.Kontaktsektion');
  const contact = section?.querySelector('#step-contact');
  if (!contact) return;

  const start = section.querySelector('#step-start');
  const monthSelect = section.querySelector('#projectEnd');
  const error = contact.querySelector('#quoteError');
  let category;
  let branch;

  // Anchor dates on the first of each month, including the month two years ahead.
  function updateMonths() {
    const now = new Date();
    const format = new Intl.DateTimeFormat('sv-SE', { month: 'long', year: 'numeric' });
    const previous = monthSelect.value;
    monthSelect.options.length = 1;

    for (let offset = 0; offset <= 24; offset++) {
      const month = new Date(now.getFullYear(), now.getMonth() + offset, 1);
      const text = format.format(month);
      const label = text[0].toLocaleUpperCase('sv-SE') + text.slice(1);
      monthSelect.add(new Option(label, label, false, label === previous));
    }
  }

  updateMonths();

  function showStep(next) {
    section.querySelector('.step.active')?.classList.remove('active');
    next.classList.add('active');
    next.querySelector('h2').focus({ preventScroll: true });
    next.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  start.querySelectorAll('[data-next]').forEach(button => {
    button.addEventListener('click', () => {
      category = button.dataset.value;
      branch = section.querySelector('#' + button.dataset.next);
      if (branch.contains(monthSelect)) updateMonths();
      showStep(branch);
    });
  });

  section.querySelectorAll('.quote-choices').forEach(options => {
    options.addEventListener('submit', event => {
      event.preventDefault();
      if (options === branch) showStep(contact);
    });
    options.querySelector('[data-back]').addEventListener('click', () => showStep(start));
  });

  const back = contact.querySelector('[data-back]');
  back.addEventListener('click', () => {
    error.hidden = true;
    showStep(branch);
  });

  function selectedAnswers() {
    if (!branch || !contact.classList.contains('active')) return;
    const params = { category };
    const labels = {
      pool_type: 'Pooltyp',
      pool_size: 'Storlek',
      pool_shape: 'Utformning',
      pool_liner: 'Liner',
      pool_cover: 'Poolskydd',
      pool_heating: 'Värme',
      addons: 'Tillval',
      site_description: branch.id === 'step-pool' ? 'Underlag' : 'Platsbeskrivning',
      timeline: branch.id === 'step-pool' ? 'Önskat projektslut' : 'Tidslinje',
      spa_type: 'Spatyp',
      spa_placement: 'Placering',
      spa_massage: 'Massage',
      turnkey_scope: 'Omfattning (Helentreprenad)',
      service_type: 'Typ av ärende',
      agreement_for: 'Avser',
      agreement_plan: 'Önskat serviceavtal'
    };

    const answers = new FormData(branch);
    const lines = ['Kategori: ' + category];
    for (const key of new Set(answers.keys())) {
      const value = answers.getAll(key).filter(Boolean).join(', ');
      if (!value) continue;
      params[key] = value;
      lines.push(labels[key] + ': ' + value);
    }
    params.summary = lines.join('\n');
    return params;
  }

  bindContactSubmission(contact, selectedAnswers, () => {
    showStep(section.querySelector('#step-thanks'));
  });
});

// Build the enquiry from the card and the options selected at the time of the click.
function getEnquiryDetails(trigger) {
  if (trigger.dataset.enquiry === 'agreement') {
    const title = trigger.closest('.AvtalCard').querySelector('h3').textContent.trim();
    const plan = title[0] + title.slice(1).toLocaleLowerCase('sv-SE');
    const toggle = document.querySelector('input[name="planToggle"]:checked');
    const scope = toggle.labels[0].textContent.trim();
    return {
      selection: 'Serviceavtal ' + plan + ' – ' + scope,
      category: 'ServiceAvtal',
      agreement_plan: plan,
      agreement_for: scope.replace(' + ', ' & '),
      summary: 'Kategori: Serviceavtal\nÖnskat serviceavtal: ' + plan + '\nAvser: ' + scope
    };
  }

  const card = trigger.closest('.swimspa-card');
  const name = card.dataset.product || card.querySelector('.swimspa-front h2').textContent.trim();
  const brand = card.querySelector('.swimspa-brand')?.textContent.trim() || '';
  const variant = card.querySelector('.swimspa-variant-btn.active')?.textContent.trim() || '';
  const model = card.closest('.LamellContent') ? document.getElementById('modelName').textContent.trim() : '';
  const color = card.querySelector('.swimspa-thumbs img[aria-pressed="true"]')?.title || '';
  const includeBrand = brand && !name.toLocaleLowerCase('sv-SE').includes(brand.toLocaleLowerCase('sv-SE'));
  const selection = [includeBrand && brand, model, name, variant, color].filter(Boolean).join(' – ');
  return {
    selection,
    category: 'Produktförfrågan',
    product: name,
    product_brand: brand,
    product_variant: variant,
    product_model: model,
    product_color: color,
    summary: 'Kategori: Produktförfrågan\nProdukt: ' + selection
  };
}

onReady(() => {
  const dialog = document.getElementById('enquiry-dialog');
  if (!dialog || !document.querySelector('[data-enquiry], #spaCardGrid, #categoryGrid')) return;
  const form = dialog.querySelector('form');
  const title = dialog.querySelector('#enquiry-title');
  const intro = dialog.querySelector('#enquiry-intro');
  const introText = intro.textContent;
  const item = form.elements.namedItem('selection');
  const done = dialog.querySelector('.enquiry-done');
  let details;
  let opener;

  // Copy the field definitions once. Keep the two forms' input values and IDs independent.
  const fields = document.querySelector('#step-contact .contact-fields').cloneNode(true);
  fields.querySelectorAll('label').forEach(label => {
    const control = fields.querySelector('#' + label.htmlFor);
    control.id = 'enquiry-' + control.id;
    label.htmlFor = control.id;
  });
  fields.querySelector('textarea').rows = 3;
  item.after(fields);

  document.addEventListener('click', event => {
    const trigger = event.target.closest('button[data-enquiry]');
    if (!trigger || dialog.open) return;
    if (!dialog.showModal) {
      openPanel('3');
      return;
    }

    opener = trigger;
    details = getEnquiryDetails(trigger);
    title.textContent = details.agreement_plan ? 'Förfrågan om serviceavtal' : 'Produktförfrågan';
    intro.textContent = introText;
    form.hidden = false;
    done.hidden = true;
    form.querySelector('[role="alert"]').hidden = true;
    item.value = details.selection;
    dialog.showModal();
    dialog.scrollTop = 0;
  });

  dialog.addEventListener('click', event => {
    if (form.getAttribute('aria-busy') === 'true') return;
    if (event.target === dialog || event.target.closest('[data-dismiss]')) dialog.close();
  });
  dialog.addEventListener('cancel', event => {
    if (form.getAttribute('aria-busy') === 'true') event.preventDefault();
  });
  dialog.addEventListener('close', () => {
    form.reset();
    details = null;
    opener?.focus({ preventScroll: true });
  });

  bindContactSubmission(form, () => dialog.open && !form.hidden && details, () => {
    form.hidden = true;
    form.reset();
    title.textContent = 'Tack för din förfrågan!';
    intro.textContent = 'Vi har tagit emot din förfrågan och återkommer till dig inom kort.';
    done.hidden = false;
    dialog.scrollTop = 0;
    title.focus({ preventScroll: true });
  });
});

// Service agreement toggle

function selectServicePlan(plan) {
  const radios = document.querySelectorAll('input[name="planToggle"]');
  const radio = Array.from(radios).find(input => input.value === plan);
  if (radio && !radio.checked) {
    radio.checked = true;
    radio.dispatchEvent(new Event("change"));
  }
}

onReady(() => {
  const toggleRadios = document.querySelectorAll(
    'input[name="planToggle"]'
  );

  const dynamicElements = document.querySelectorAll('.dynamic-text');

  function updateContent(selectedOption) {
    dynamicElements.forEach(el => {
      if (Object.prototype.hasOwnProperty.call(el.dataset, selectedOption)) {
        const newContent = el.dataset[selectedOption].trim();

        const targetToHide = el.tagName === 'TD'
          ? el.closest('tr')
          : el;

        if (newContent === '') {
          if (targetToHide) {
            targetToHide.style.display = 'none';
          }
        } else {
          if (targetToHide) {
            targetToHide.style.display = '';
          }

          el.innerHTML = newContent;
        }
      }
    });
  }

  const url = new URL(window.location.href);
  const panel = url.searchParams.get("panel");

  // Set the plan before scrolling so the prices and service rows are in place.
  if (panel === "0") selectServicePlan(url.searchParams.get("plan"));

  toggleRadios.forEach(radio => {
    if (radio.checked) updateContent(radio.value);
    radio.addEventListener("change", () => {
      updateContent(radio.value);
      if (panel === "0" && url.searchParams.get("plan") !== radio.value) {
        url.searchParams.set("plan", radio.value);
        history.replaceState(history.state, "", url);
      }
    });
  });

  if (panel && /^\d+$/.test(panel)) openPanel(panel);
});


// Hamburger menu

onReady(() => {
  const hamburger = document.querySelector('.hamburger-btn');
  const header = document.querySelector('header');

  if (!hamburger || !header) return;

  hamburger.addEventListener('click', () => {
    const isOpen = header.classList.toggle('menu-open');

    hamburger.setAttribute('aria-expanded', String(isOpen));
  });
});


// Spabad / Swimspa / Grillar / Pooltak
// Standard pricing is the default.
// Use data-price-mode="variants" for Pris1, Pris2, Pris3 etc.

let productsData = [];


// 1. Robust CSV parser

function parseCSV(text) {
  const rows = [];

  let row = [];
  let cell = "";
  let inQuotes = false;

  function finishRow() {
    row.push(cell.trim());

    if (row.some(col => col !== "")) {
      rows.push(row);
    }

    row = [];
    cell = "";
  }

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        cell += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }

    } else if (char === "," && !inQuotes) {
      row.push(cell.trim());
      cell = "";

    } else if (!inQuotes && (char === "\n" || char === "\r")) {
      finishRow();

      if (char === "\r" && nextChar === "\n") {
        i++;
      }

    } else {
      cell += char;
    }
  }

  if (inQuotes) {
    throw new Error("Oavslutat citattecken i CSV-filen.");
  }

  finishRow();

  const headers = rows.shift() || [];

  return rows.map(values => {
    return Object.fromEntries(
      headers.map((header, index) => [
        header,
        values[index] || ""
      ])
    );
  });
}


// 2. Fix Windows backslashes in CSV image paths

function fixPath(path) {
  return path ? path.replace(/\\/g, "/").trim() : "";
}


// 3. Extract price variants from Pris1, Pris2, Pris3 etc.

function getPriceVariants(item) {
  const variants = [];

  const priceKeys = Object.keys(item)
    .filter(key => /^Pris\d+$/i.test(key))
    .sort((a, b) => {
      return Number(a.slice(4)) - Number(b.slice(4));
    });

  for (const key of priceKeys) {
    const value = (item[key] || "").trim();

    if (!value) continue;

    const match = value.match(
      /^(.+?)\s*\(\s*(\d[\d\s.,]*?)\s*(?:kr)?\s*\)$/i
    );

    if (!match) {
      console.warn(
        "Ogiltigt prisalternativ:",
        item.Namn,
        key,
        value
      );

      continue;
    }

    variants.push({
      label: match[1].trim(),
      price: match[2].trim()
    });
  }

  return variants;
}


// 4. Update selected variant and displayed price

function selectSpaVariant(card, button) {
  const price = button.dataset.price;
  const variant = button.dataset.variant;

  card.dataset.selectedVariant = variant;
  card.dataset.selectedPrice = price;

  const priceElement = card.querySelector(".swimspa-price-value");

  if (priceElement) {
    priceElement.textContent = `${price} kr`;
  }

  card.querySelectorAll(".swimspa-variant-btn").forEach(option => {
    const isSelected = option === button;

    option.classList.toggle("active", isSelected);
    option.setAttribute("aria-pressed", String(isSelected));
  });
}


// 5. Render all products as flip cards

function renderSpaCards(products, container) {
  const priceMode = container.dataset.priceMode || "standard";
  const useVariants = priceMode === "variants";

  const fragment = document.createDocumentFragment();

  products.forEach(item => {
    const name = item["Namn"] || "";
    const description = item["Beskrivning"] || "";
    const brand = item["Märke"] || "";

    const card = document.createElement("div");

    card.className = "swimspa-card";

    card.dataset.product = name;
    card.dataset.selectedVariant = "";
    card.dataset.selectedPrice = item["Nuvarande pris"] || "";

    card.innerHTML = `
      <div class="swimspa-card-inner">

        <!-- FRONT OF CARD -->

        <div class="swimspa-front">
        
          <span class="swimspa-brand"></span>
          
          <h2></h2>

          <div class="swimspa-img-wrap">
            <img class="swimspa-main-img" alt="">
          </div>

          <div class="swimspa-thumbs"></div>

          <p class="swimspa-short-desc"></p>

          <button type="button" class="flip-trigger">
            MER INFO
          </button>

        </div>

        <!-- BACK OF CARD -->

        <div class="swimspa-back" inert>

          <div class="swimspa-back-header">

            <div class="swimspa-price-container">

              <p class="swimspa-old-price"></p>

              <p class="swimspa-price"
                 aria-live="polite"
                 aria-atomic="true">

                <strong class="swimspa-price-value"></strong>

                <span>inkl moms</span>

              </p>

              <p class="swimspa-shipping">
                Frakt tillkommer
              </p>

            </div>

            <button
              type="button"
              class="swimspa-flip-back flip-trigger"
              aria-label="Stäng"
            >
              ← Tillbaka
            </button>

          </div>

          <!-- Variant buttons are inserted here automatically -->

          <div class="swimspa-back-scroll">

            <h4>Teknisk specifikation</h4>

            <ul></ul>

          </div>

          <button type="button" data-enquiry="product" aria-haspopup="dialog">
            BESTÄLL
          </button>

        </div>

      </div>
    `;

    const find = selector => card.querySelector(selector);

    // Product name and description

    find("h2").textContent = name;
    find(".swimspa-short-desc").textContent = description;
        if (brand) {
      find(".swimspa-brand").textContent = brand;
    } else {
      find(".swimspa-brand").remove();
    }

    // Collect all image columns automatically

    const imageKeys = Object.keys(item)
      .filter(key => /^Bild\d+$/i.test(key))
      .sort((a, b) => {
        return Number(a.slice(4)) - Number(b.slice(4));
      });

    // Include Topview and Sideview first

    const imageList = [
      ...new Set(
        ["Topview", "Sideview", ...imageKeys]
          .map(key => fixPath(item[key]))
          .filter(Boolean)
      )
    ];

    // Main product image

    const mainImg = find(".swimspa-main-img");
    const mainSrc = imageList[0] || fixPath(item["Hero"]);

    if (mainSrc) {
      mainImg.src = mainSrc;
      mainImg.alt = name;
    } else {
      mainImg.remove();
    }

    // Thumbnail images

    const thumbs = find(".swimspa-thumbs");

    // Keep the first thumbnail for the Lamell colour label.
    if (imageList.length < 2) {
      thumbs.style.display = "none";
    }

    imageList.forEach((src, index) => {
      const thumb = document.createElement("img");

      thumb.src = src;
      thumb.alt = `${name} - bild ${index + 1}`;
      thumb.loading = "lazy";

      if (index === 0) {
        thumb.classList.add("active");
      }

      thumbs.appendChild(thumb);
    });

    // Technical specifications

    const specifications = (item["Specifikationer"] || "")
      .split(/\r\n?|\n/)
      .map(line => line.trim())
      .filter(Boolean);

    specifications.forEach(line => {
      const li = document.createElement("li");

      li.textContent = line;

      find(".swimspa-back-scroll ul").appendChild(li);
    });

    // Price variants

    const variants = useVariants
      ? getPriceVariants(item)
      : [];

    const hasVariants = variants.length > 0;

    // Regular strikethrough price

    const oldPriceElement = find(".swimspa-old-price");

    if (!hasVariants && item["Ordinarie pris"]) {
      oldPriceElement.textContent = `${item["Ordinarie pris"]} kr`;
    } else {
      oldPriceElement.remove();
    }

    // VARIANT PRICING

    if (hasVariants) {
      const variantContainer = document.createElement("div");

      variantContainer.className = "swimspa-variants";

      variantContainer.setAttribute("role", "group");

      variantContainer.setAttribute(
        "aria-label",
        `Välj storlek för ${name}`
      );

      variants.forEach(variant => {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "swimspa-variant-btn";

        button.dataset.price = variant.price;
        button.dataset.variant = variant.label;

        // Automatically append metres to dimensions

        const dimensions =
          /^\d+(?:[.,]\d+)?(?:\s*[x×]\s*\d+(?:[.,]\d+)?)+$/i;

        button.textContent = dimensions.test(variant.label)
          ? `${variant.label} m`
          : variant.label;

        variantContainer.appendChild(button);
      });

      find(".swimspa-back-header").after(variantContainer);

      selectSpaVariant(
        card,
        variantContainer.firstElementChild
      );
    }

    // STANDARD PRICING

    else if (item["Nuvarande pris"]) {
      find(".swimspa-price-value").textContent =
        `${item["Nuvarande pris"]} kr`;
    }

    // FALLBACK IF NO PRICE IS AVAILABLE

    else {
      find(".swimspa-price-value").textContent =
        "Pris på förfrågan";

      find(".swimspa-price span").remove();
    }

    fragment.appendChild(card);
  });

  container.replaceChildren(fragment);
}


// 6. Fetch CSV specified by the HTML page

async function loadSpaCards() {
  const spaGrid = document.getElementById("spaCardGrid");

  if (!spaGrid) return;

  const csvFile = spaGrid.dataset.csv;

  try {
    if (!csvFile) {
      throw new Error("Ingen CSV-fil angiven i data-csv.");
    }

    const response = await fetch(csvFile);

    if (!response.ok) {
      throw new Error(`HTTP error: ${response.status}`);
    }

    const csvText = await response.text();

    productsData = parseCSV(csvText);

    renderSpaCards(productsData, spaGrid);

  } catch (error) {
    console.error(
      "Kunde inte ladda produktdata från CSV:",
      error
    );

    spaGrid.textContent =
      "Produkterna kunde inte laddas. Försök igen senare.";
  }
}


// 7. Thumbnail image switcher

function switchSwimspaThumb(thumb) {
  const card = thumb.closest(".swimspa-card");

  if (!card) return;

  const mainImg = card.querySelector(".swimspa-main-img");

  if (!mainImg) return;

  mainImg.src = thumb.src;
  mainImg.alt = thumb.alt;

  card.querySelectorAll(".swimspa-thumbs img").forEach(img => {
    img.classList.toggle("active", img === thumb);
  });
}


// 8. Thumbnail hover

document.addEventListener("mouseover", (e) => {
  const thumb = e.target.closest(".swimspa-thumbs img");

  if (!thumb) return;

  switchSwimspaThumb(thumb);
});


// 9. Handle variant selection, thumbnails and card flipping

document.addEventListener("click", (e) => {
  const card = e.target.closest(".swimspa-card");

  if (!card) return;

  // Price variant selection

  const variantBtn = e.target.closest(".swimspa-variant-btn");

  if (variantBtn) {
    selectSpaVariant(card, variantBtn);
    return;
  }

  // Thumbnail tap on touchscreens

  const thumb = e.target.closest(".swimspa-thumbs img");

  if (thumb) {
    switchSwimspaThumb(thumb);
    return;
  }

  // MER INFO and Tillbaka buttons

  const flipBtn = e.target.closest(".flip-trigger");

  if (flipBtn) {
    const flipped = card.classList.toggle("flipped");

    const front = card.querySelector(".swimspa-front");
    const back = card.querySelector(".swimspa-back");

    if (!front || !back) return;

    front.inert = flipped;
    back.inert = !flipped;

    const visibleSide = flipped ? back : front;

    visibleSide.querySelector(".flip-trigger")?.focus({
      preventScroll: true
    });
  }
});


// 10. Initialise product cards when the page is ready

onReady(loadSpaCards);


// 11. Tillbehör och lamellöverdrag – en gemensam sida per sortiment.
// Samma data-value-index används i sidhuvudet, på fliken och i URL:ens hash.
// data-index är reserverat för sidans övriga paneler.
function setupProductCategories() {
  const menu = document.querySelector(".Reservmenu[data-catalog]");
  let grid = document.getElementById("categoryGrid");
  if (!menu || !grid) return;

  const tabs = new Map(
    [...menu.querySelectorAll("a[data-value-index][data-csv]")]
      .map(link => [link.dataset.valueIndex, link])
  );
  const first = tabs.values().next().value;
  if (!first) return;

  const isCover = menu.dataset.catalog === "lamell";
  const cache = new Map();
  const selectedTab = () => tabs.get(location.hash.slice(1)) || first;

  // Vid byte från en annan sida fungerar de vanliga länkarna även i en ny flik.
  // På samma sida byter vi endast kategori och behåller eventuell frågesträng.
  document.querySelectorAll("header a[data-value-index]").forEach(link => {
    const tab = tabs.get(link.dataset.valueIndex);
    if (!tab) return;

    link.addEventListener("click", event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      window.scrollTo(0, 0);
      if (location.hash !== tab.hash) location.hash = tab.hash;
    });
  });

  function selectTab(tab) {
    tabs.forEach(link => {
      link.classList.toggle("CurrentReserv", link === tab);
      if (link === tab) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
    document.title = tab.textContent.trim() + " | Elite Pool design";
  }

  async function loadCategory(tab) {
    const response = await fetch(tab.dataset.csv);
    if (!response.ok) throw new Error(tab.dataset.csv + " – HTTP " + response.status);

    const rows = parseCSV(await response.text());
    if (!rows.length) throw new Error("Tom produktfil: " + tab.dataset.csv);

    // Bygg korten utanför sidan. Behåll valda bilder och prisalternativ vid återbesök.
    const next = grid.cloneNode(false);
    next.dataset.csv = tab.dataset.csv;
    next.dataset.priceMode = tab.dataset.priceMode || "standard";
    next.setAttribute("aria-label", tab.textContent.trim());
    next.setAttribute("aria-busy", "false");
    renderSpaCards(rows, next);
    if (isCover) prepareLamellCards(rows, next);
    return { rows, next };
  }

  async function showCategory() {
    const tab = selectedTab();
    menu.querySelector("[role=alert]")?.remove();
    grid.setAttribute("aria-busy", "true");
    if (!grid.firstElementChild) selectTab(tab);

    try {
      if (!cache.has(tab)) cache.set(tab, loadCategory(tab));
      const { rows, next } = await cache.get(tab);
      if (tab !== selectedTab()) return;

      if (isCover) {
        const model = rows.find(row => row.Modell) || rows[0];
        const photo = document.getElementById("modelPhoto");
        photo.src = fixPath(model.Modellbild);
        photo.alt = model.Bildtext || model.Modell;
        document.getElementById("modelName").textContent = model.Modell;
        document.getElementById("modelIntro").textContent = model.Ingress;
      }
      selectTab(tab);
      productsData = rows;
      if (next !== grid) grid.replaceWith(next);
      grid = next;
      grid.setAttribute("aria-busy", "false");
    } catch (error) {
      cache.delete(tab);
      if (tab !== selectedTab()) return;
      console.error("Kunde inte visa kategorin:", error);
      grid.setAttribute("aria-busy", "false");
      const retry = document.createElement("button");
      retry.type = "button";
      retry.textContent = "Ladda " + tab.textContent.trim() + " igen";
      retry.addEventListener("click", showCategory);
      const notice = document.createElement("div");
      notice.setAttribute("role", "alert");
      notice.append(retry);
      menu.append(notice);
    }
  }

  window.addEventListener("hashchange", showCategory);
  showCategory();
}


// 12. Lamellkort med färgnamn och produktspecifikationer
function prepareLamellCards(rows, grid) {
  grid.querySelectorAll(".swimspa-card").forEach((card, index) => {
    const item = rows[index];
    const thumbs = [...card.querySelectorAll(".swimspa-thumbs img")];
    const description = card.querySelector(".swimspa-short-desc");
    const color = document.createElement("strong");
    color.setAttribute("aria-live", "polite");
    description.prepend(color, document.createElement("br"));

    // Knyt varje färgnamn till rätt bild även om en bildkolumn lämnas tom.
    const colors = new Map();
    for (const key of Object.keys(item)) {
      const match = key.match(/^Bild(\d+)$/i);
      if (match && item[key]) colors.set(fixPath(item[key]), item["Färg" + match[1]]);
    }
    function selectColor(thumb) {
      color.textContent = "Färg: " + thumb.title;
      thumbs.forEach(img => img.setAttribute("aria-pressed", String(img === thumb)));
    }

    thumbs.forEach(thumb => {
      thumb.title = colors.get(thumb.getAttribute("src")) || item.Namn;
      thumb.alt = item.Namn + " – " + thumb.title;
      thumb.tabIndex = 0;
      thumb.setAttribute("role", "button");
      thumb.addEventListener("mouseover", () => selectColor(thumb));
      thumb.addEventListener("click", () => selectColor(thumb));
      thumb.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          thumb.click();
        }
      });
    });
    if (thumbs.length) {
      selectColor(thumbs[0]);
      card.querySelector(".swimspa-main-img").alt = thumbs[0].alt;
    }

    // Behåll den gemensamma pris- och fraktinformationen från renderSpaCards.
    card.querySelector(".swimspa-back > button").textContent = "KONTAKTA OSS";
  });
}


onReady(setupProductCategories);
