/* poya.kaalam — booking form and site interactions */
const CONFIG = {
  WHATSAPP_NUMBER: "918891441710", // Country code included; no +, spaces or hyphens.
  INSTAGRAM_URL: "https://www.instagram.com/poya.kaalam/",
  REELS: [
    { file: "reels/reel1.mp4", poster: "reels/reel1.jpg" },
    { file: "reels/reel2.mp4", poster: "reels/reel2.jpg" }
  ]
};

const form = document.getElementById("bookingForm");
const success = document.getElementById("success");
const dateInput = document.getElementById("date");
const langBtn = document.getElementById("langBtn");
let lastWhatsAppURL = "";

// Keep editable social link and reel filenames in CONFIG.
document.querySelector("footer a[href*='instagram.com']").href = CONFIG.INSTAGRAM_URL;
document.querySelectorAll(".reel-preview video").forEach((video, index) => {
  video.src = CONFIG.REELS[index].file;
  video.poster = CONFIG.REELS[index].poster;
});

// Set the earliest delivery date to the visitor's local date.
const now = new Date();
const localToday = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
  .toISOString().slice(0, 10);
dateInput.min = localToday;
document.getElementById("year").textContent = new Date().getFullYear();

function setError(field, message) {
  const target = document.getElementById(`${field}Error`);
  if (target) target.textContent = message;
}

function clearErrors() {
  document.querySelectorAll(".error").forEach((element) => {
    element.textContent = "";
  });
}

function validateForm() {
  clearErrors();
  let valid = true;

  const name = document.getElementById("name").value.trim();
  const brand = document.getElementById("brand").value.trim();
  const phone = document.getElementById("phone").value.trim();
  const date = dateInput.value;
  const selectedMoods = [...document.querySelectorAll('input[name="mood"]:checked')];
  const assets = document.querySelector('input[name="assets"]:checked');
  const reference = document.getElementById("reference").value.trim();

  if (!name) {
    setError("name", "Please enter your name.");
    valid = false;
  }
  if (!brand) {
    setError("brand", "Please enter your brand or business name.");
    valid = false;
  }
  if (!/^\+?[0-9\s()-]{8,20}$/.test(phone) || phone.replace(/\D/g, "").length < 8) {
    setError("phone", "Please enter a valid WhatsApp number.");
    valid = false;
  }
  if (selectedMoods.length === 0) {
    setError("mood", "Please select at least one style or mood.");
    valid = false;
  }
  if (!assets) {
    setError("assets", "Please select Yes or No.");
    valid = false;
  }
  if (!date) {
    setError("date", "Please select a delivery date.");
    valid = false;
  } else if (date < localToday) {
    setError("date", "Please choose today or a future date.");
    valid = false;
  }
  if (reference) {
    try {
      const url = new URL(reference);
      if (!["http:", "https:"].includes(url.protocol)) throw new Error("Invalid protocol");
    } catch {
      setError("reference", "Please enter a valid link starting with https://");
      valid = false;
    }
  }
  if (!document.getElementById("consent").checked) {
    setError("consent", "Please agree to be contacted on WhatsApp.");
    valid = false;
  }

  if (!valid) {
    const firstError = document.querySelector(".error:not(:empty)");
    firstError?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  return valid;
}

function fieldValue(id) {
  return document.getElementById(id).value.trim() || "Not provided";
}

function buildWhatsAppMessage() {
  const moods = [...document.querySelectorAll('input[name="mood"]:checked')]
    .map((item) => item.value).join(", ");
  const assets = document.querySelector('input[name="assets"]:checked').value;
  const requestedDate = new Date(`${dateInput.value}T12:00:00`);
  const formattedDate = requestedDate.toLocaleDateString("en-IN", {
    day: "2-digit", month: "long", year: "numeric"
  });

  return `🎬 *New Reel Request: poya.kaalam*

👤 *Name:* ${fieldValue("name")}
🏢 *Brand:* ${fieldValue("brand")}
📱 *WhatsApp:* ${fieldValue("phone")}
📸 *Instagram:* ${fieldValue("instagram")}

🎨 *Style / Mood:* ${moods}
📂 *Logo / Photos / Videos:* ${assets}
🔗 *Reference Reel:* ${fieldValue("reference")}

📅 *Delivery Date:* ${formattedDate}

📝 *Additional Details:*
${fieldValue("notes")}

━━━━━━━━━━━━━━
✨ New creative opportunity!
Sent through poya.kaalam website.`;
}

function openWhatsApp() {
  if (!lastWhatsAppURL) return;
  window.open(lastWhatsAppURL, "_blank", "noopener,noreferrer");
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!validateForm()) return;

  const message = buildWhatsAppMessage();
  lastWhatsAppURL = `https://wa.me/${CONFIG.WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

  // Reveal confirmation first; the customer still presses Send in WhatsApp.
  form.hidden = true;
  success.hidden = false;
  document.getElementById("fallback").href = lastWhatsAppURL;
  success.scrollIntoView({ behavior: "smooth", block: "center" });

  // The form submit is a direct user action, so browsers generally allow this tab.
  openWhatsApp();
});

// Small English / Malayalam toggle for the main headings and navigation.
let currentLanguage = "en";
langBtn.addEventListener("click", () => {
  currentLanguage = currentLanguage === "en" ? "ml" : "en";
  document.documentElement.lang = currentLanguage;

  document.querySelectorAll("[data-en]").forEach((element) => {
    element.textContent = element.dataset[currentLanguage];
  });
  document.querySelectorAll("[data-en-html]").forEach((element) => {
    element.innerHTML = element.dataset[`${currentLanguage}Html`];
  });
  langBtn.textContent = currentLanguage === "en" ? "മലയാളം" : "English";
});
