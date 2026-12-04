// Display hidden sections
// Helper function to activate and scroll to a specific panel
function openPanel(targetIndex) {
  const targetPanel = document.querySelector(`.Hidden[data-index="${targetIndex}"]`);
  if (!targetPanel) return;

  // Highlight all matching triggers
  document.querySelectorAll(`[data-index="${targetIndex}"]:not(.Hidden)`).forEach(match => {
    match.classList.add('active');
  });

  // Show the panel and scroll to it
  targetPanel.classList.add('active');
  targetPanel.scrollIntoView({
    behavior: 'smooth',
    block: 'start'
  });
}

// 1. Handle clicks on triggers
const triggers = document.querySelectorAll('[data-index]:not(.Hidden)');

triggers.forEach(trigger => {
  trigger.addEventListener('click', (e) => {
    e.preventDefault();
    const targetIndex = trigger.dataset.index;
    const targetPanel = document.querySelector(`.Hidden[data-index="${targetIndex}"]`);

    if (targetPanel) {
      // We are already on index.html (the panel exists here)
      openPanel(targetIndex);
    } else {
      // We are on a subpage -> redirect to index.html with the index in the URL
      // Note: If subpages are in a subfolder, change this to `../index.html?panel=${targetIndex}`
      window.location.href = `index.html?panel=${targetIndex}`;
    }
  });
});

// 2. Check the URL when index.html finishes loading
window.addEventListener('DOMContentLoaded', () => {
  const urlParams = new URLSearchParams(window.location.search);
  const panelToOpen = urlParams.get('panel');

  if (panelToOpen) {
    openPanel(panelToOpen);
  }
});


function setupDropdownMenu() {
  const supportsHover = window.matchMedia('(hover: hover)').matches;

  document.querySelectorAll('.dropdown').forEach(dropdown => {
    const btn = dropdown.querySelector('.drop-btn');

    // Desktop: Open and close on mouse hover
    if (supportsHover) {
      dropdown.addEventListener('mouseenter', () => {
        dropdown.classList.add('open');
      });

      dropdown.addEventListener('mouseleave', () => {
        dropdown.classList.remove('open');
      });
    }

    // Mobile/Touch: Open immediately on first tap via pointerup
    if (btn) {
      btn.addEventListener('pointerup', (e) => {
        if (e.pointerType === 'mouse' && supportsHover) return;

        e.preventDefault();
        e.stopPropagation();

        // Close any other open dropdowns
        document.querySelectorAll('.dropdown.open').forEach(other => {
          if (other !== dropdown) other.classList.remove('open');
        });

        dropdown.classList.toggle('open');
      });

      // Block the browser's trailing 'click' event so it doesn't instantly close the menu
      btn.addEventListener('click', (e) => {
        if (window.innerWidth <= 900 || !supportsHover) {
          e.preventDefault();
          e.stopPropagation();
        }
      });
    }

    // Close dropdown and mobile hamburger menu when a link inside is tapped
    dropdown.querySelectorAll('.dropdown-menu a').forEach(link => {
      link.addEventListener('click', () => {
        dropdown.classList.remove('open');
        document.querySelector('header')?.classList.remove('menu-open');
      });
    });
  });
}

setupDropdownMenu();




// Contact form

document.addEventListener("DOMContentLoaded", () => {
  const formState = {
    category: "",
    pool_type: "",
    pool_size: "",
    pool_shape: "",
    spa_type: "",
    spa_capacity: "",
    spa_placement: "",
    turnkey_scope: "",
    service_type: "",
    addons: "",
    site_description: "",
    timeline: "",
    postal_code: "",
    user_name: "",
    user_email: "",
    user_phone: "",
    message: "",
    summary: ""
  };

  const multiSelections = {};
  const stepHistory = ["step-start"];

  window.goToStep = function(stepId) {
    const target = document.getElementById(stepId);
    if (!target) {
      alert("Fel: Hittade inte sektionen med id='" + stepId + "' i HTML-koden.");
      return;
    }
    document.querySelectorAll('.step').forEach(el => el.classList.remove('active'));
    target.classList.add('active');
    stepHistory.push(stepId);

    target.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });
  };

    window.goBack = function() {
    if (stepHistory.length > 1) {
      const currentStepId = stepHistory.pop();
      const currentStepEl = document.getElementById(currentStepId);

      // Clear selected buttons and multi-select state in the step the user is leaving
      if (currentStepEl) {
        currentStepEl.querySelectorAll('.choice-btn.selected').forEach(btn => {
          btn.classList.remove('selected');
          const key = btn.getAttribute('data-key');
          if (key) {
            delete multiSelections[key];
            formState[key] = "";
          }
        });
      }

      const previousStep = stepHistory[stepHistory.length - 1];
      const target = document.getElementById(previousStep);

      document.querySelectorAll('.step').forEach(el => el.classList.remove('active'));
      target.classList.add('active');

      target.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }
  };


  // 1. Dedicated handler for "Nästa →" buttons
  document.querySelectorAll('.nav-next').forEach(btn => {
    btn.addEventListener('click', function() {
      const nextStepId = this.getAttribute('data-next');
      if (nextStepId) {
        goToStep(nextStepId);
      }
    });
  });

  // 2. Handler for option choice buttons
  document.querySelectorAll('.choice-btn').forEach(button => {
    button.addEventListener('click', function() {
      const key = this.getAttribute('data-key');
      const value = this.getAttribute('data-value');
      const nextStepId = this.getAttribute('data-next');
      const isMulti = this.getAttribute('data-multi') === "true";

      if (key) {
        if (isMulti) {
          if (!multiSelections[key]) multiSelections[key] = [];

          if (this.classList.contains('selected')) {
            this.classList.remove('selected');
            multiSelections[key] = multiSelections[key].filter(item => item !== value);
          } else {
            this.classList.add('selected');
            multiSelections[key].push(value);
          }

          formState[key] = multiSelections[key].join(", ");
        } else {
          const group = this.closest('.option-group') || this.parentElement;
          group.querySelectorAll('.choice-btn').forEach(btn => btn.classList.remove('selected'));
          this.classList.add('selected');

          formState[key] = value;
        }
      }

      if (nextStepId) {
        setTimeout(() => {
          goToStep(nextStepId);
        }, 200);
      }
    });
  });

   // 3. Final submission to EmailJS (triggered directly by onclick="sendQuote(event)")
  window.sendQuote = async function(e) {
    if (e) e.preventDefault();

    const submitBtn = document.getElementById('submitBtn');
    const nameInput = document.getElementById('userName');
    const emailInput = document.getElementById('userEmail');

    const nameVal = nameInput ? nameInput.value.trim() : "";
    const emailVal = emailInput ? emailInput.value.trim() : "";

    if (!nameVal || !emailVal) {
      alert("Vänligen fyll i både namn och e-postadress.");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Skickar...";

    const finalData = {
      user_name: nameVal,
      user_email: emailVal,
      user_phone: "Ej angivet",
      postal_code: "Ej angivet",
      message: "Inget meddelande bifogat.",
      category: "Offertförfrågan",
      summary: ""
    };

    // Grab all highlighted choice buttons
    const groupedChoices = {};
    document.querySelectorAll('.choice-btn.selected').forEach(btn => {
      const key = btn.getAttribute('data-key');
      const val = btn.getAttribute('data-value');
      if (key && val) {
        if (!groupedChoices[key]) groupedChoices[key] = [];
        groupedChoices[key].push(val);
      }
    });

    for (const [key, vals] of Object.entries(groupedChoices)) {
      finalData[key] = vals.join(", ");
    }

    // Grab all non-empty inputs & textareas with data-key
    document.querySelectorAll('[data-key]').forEach(el => {
      if ((el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.value.trim() !== "") {
        finalData[el.getAttribute('data-key')] = el.value.trim();
      }
    });

    const labelMap = {
      category: "Kategori",
      pool_type: "Pooltyp",
      pool_size: "Storlek",
      pool_shape: "Form",
      spa_type: "Spabadstyp",
      spa_capacity: "Antal personer",
      spa_placement: "Placering",
      turnkey_scope: "Omfattning (Helentreprenad)",
      service_type: "Typ av ärende",
      addons: "Tillval",
      site_description: "Platsbeskrivning",
      timeline: "Tidslinje"
    };

    const summaryLines = [];
    const contactKeys = ["user_name", "user_email", "user_phone", "postal_code", "message", "summary"];

    for (const [key, val] of Object.entries(finalData)) {
      if (val && !contactKeys.includes(key)) {
        const label = labelMap[key] || key;
        summaryLines.push(`${label}: ${val}`);
      }
    }

    finalData.summary = summaryLines.length > 0 ? summaryLines.join("\n") : "Inga specifika tillval valda.";

    const payload = {
      service_id: "service_4c2frgj",
      template_id: "template_q9wyx6g",
      user_id: "hu0Bgmj0N6Ebvuo6C",
      template_params: finalData
    };

    try {
      const response = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        goToStep("step-thanks");
      } else {
        const errorText = await response.text();
        alert("EmailJS-fel: " + errorText);
        submitBtn.disabled = false;
        submitBtn.textContent = "Skicka förfrågan";
      }
    } catch (err) {
      alert("Nätverksfel: " + err.message);
      submitBtn.disabled = false;
      submitBtn.textContent = "Skicka förfrågan";
    }
  };
});

document.addEventListener('DOMContentLoaded', () => {
  const toggleRadios = document.querySelectorAll('input[name="planToggle"]');
  // Removed ".AvtalCard" so it finds .dynamic-text inside tables too
  const dynamicElements = document.querySelectorAll('.dynamic-text');

  function updateContent(selectedOption) {
    dynamicElements.forEach(el => {
      if (Object.prototype.hasOwnProperty.call(el.dataset, selectedOption)) {
        const newContent = el.dataset[selectedOption].trim();
        // If the element is a table cell, hide/show the entire <tr> row
        const targetToHide = el.tagName === 'TD' ? el.closest('tr') : el;

        if (newContent === '') {
          if (targetToHide) targetToHide.style.display = 'none';
        } else {
          if (targetToHide) targetToHide.style.display = '';
          el.innerHTML = newContent;
        }
      }
    });
  }

  toggleRadios.forEach(radio => {
    radio.addEventListener('change', (e) => {
      updateContent(e.target.value);
    });
  });

  // Load default selection immediately
  const checkedRadio = document.querySelector('input[name="planToggle"]:checked');
  updateContent(checkedRadio ? checkedRadio.value : 'opt1');
});

// Listen for clicks on any link/button with data-set-plan
document.querySelectorAll('[data-set-plan]').forEach(link => {
  link.addEventListener('click', () => {
    const targetPlan = link.dataset.setPlan; // "opt1", "opt2", or "opt3"
    const matchingRadio = document.querySelector(`input[name="planToggle"][value="${targetPlan}"]`);

    if (matchingRadio && !matchingRadio.checked) {
      matchingRadio.checked = true;
      // Manually dispatch 'change' so the pill slides and all cards/tables update
      matchingRadio.dispatchEvent(new Event('change'));
    }
  });
});

const hamburger = document.querySelector('.hamburger-btn');
const header = document.querySelector('header');

hamburger.addEventListener('click', () => {
    const isOpen = header.classList.toggle('menu-open');
    hamburger.setAttribute('aria-expanded', isOpen);
});







