// Pegá aquí la URL del CSV publicado de Google Sheets.
const SHEET_CSV_URL = "";
// Usá formato internacional sin signos ni espacios para WhatsApp.
const WHATSAPP_NUMBERS = {
  oeste: "5493585727282",
  mugnaini: "5493585480005"
};
const PHONE_NUMBERS = {
  oeste: "3585727282",
  mugnaini: "3585480005"
};

const GROUP_ORDER = [
  "Desayunos y meriendas",
  "Para comer",
  "Platos y pastas",
  "Pizzas",
  "Postres",
  "Bebidas",
  "Cocteles clásicos"
];
const REQUIRED_COLUMNS = [
  "grupo", "categoria", "subcategoria", "nombre", "descripcion", "precio",
  "nota_precio", "etiquetas", "mas_pedido", "disponible", "orden"
];
const LABELS = {
  keto: "Keto",
  vegano: "Vegano",
  "harinas-alternativas": "Harinas alternativas"
};

const menuContent = document.querySelector("#menu-content");
const groupNav = document.querySelector("#group-nav");
const categoryNav = document.querySelector("#category-nav");
const searchInput = document.querySelector("#menu-search");
const clearSearchButton = document.querySelector("#clear-search");
const statusMessage = document.querySelector("#menu-status");
const emptyState = document.querySelector("#empty-state");

let menuRows = [];
let currentGroup = GROUP_ORDER[0];
let currentQuery = "";
let scrollFrame = 0;

function parseCSV(source) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quoted) {
      if (character === '"' && source[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"' && field.length === 0) {
      quoted = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && source[index + 1] === "\n") index += 1;
      row.push(field);
      if (row.some((cell) => cell.trim() !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }

  if (quoted) throw new Error("El CSV contiene una comilla sin cerrar.");
  if (field !== "" || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.trim() !== "")) rows.push(row);
  }
  if (rows.length < 2) throw new Error("El CSV no contiene productos.");

  const headers = rows[0].map((header) => header.replace(/^\uFEFF/, "").trim());
  const missingColumns = REQUIRED_COLUMNS.filter((column) => !headers.includes(column));
  if (missingColumns.length) {
    throw new Error(`Faltan columnas requeridas: ${missingColumns.join(", ")}.`);
  }

  return rows.slice(1).map((cells, rowIndex) => {
    if (cells.length !== headers.length) {
      throw new Error(`La fila ${rowIndex + 2} tiene ${cells.length} campos; se esperaban ${headers.length}.`);
    }
    return Object.fromEntries(headers.map((header, index) => [header, cells[index].trim()]));
  });
}

function isAvailable(row) {
  return !["no", "false", "0", "inactivo"].includes(
    (row.disponible || "").trim().toLocaleLowerCase("es-AR")
  );
}

function isMarked(value) {
  return ["si", "sí", "true", "1", "yes"].includes(
    (value || "").trim().toLocaleLowerCase("es-AR")
  );
}

function normalizeText(value) {
  return (value || "")
    .toLocaleLowerCase("es-AR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function getVisibleRows() {
  const query = normalizeText(currentQuery);
  return menuRows.filter((row) => {
    if (!isAvailable(row)) return false;
    if (!row.nombre.trim()) return !query;
    if (!query) return true;
    return normalizeText(`${row.nombre} ${row.descripcion}`).includes(query);
  });
}

function safeId(value) {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function sortRows(rows) {
  return rows
    .map((row, index) => ({ row, index }))
    .sort((left, right) => {
      const leftOrder = Number.parseFloat(left.row.orden);
      const rightOrder = Number.parseFloat(right.row.orden);
      const a = Number.isFinite(leftOrder) ? leftOrder : Number.MAX_SAFE_INTEGER;
      const b = Number.isFinite(rightOrder) ? rightOrder : Number.MAX_SAFE_INTEGER;
      return a - b || left.index - right.index;
    })
    .map(({ row }) => row);
}

function createNotice(text) {
  const notice = document.createElement("p");
  notice.className = "notice";
  notice.textContent = text;
  return notice;
}

function createProduct(row) {
  const item = document.createElement("article");
  const subcategory = normalizeText(row.subcategoria);
  const isAdditional = row.nota_precio.toLocaleLowerCase("es-AR") === "adicional"
    || ["adicionales", "salsas especiales"].includes(subcategory)
    || /^(adicional|agregado|dip\b)/i.test(row.nombre.trim());
  item.className = `menu-item${isAdditional ? " is-additional" : ""}`;

  const title = document.createElement("h4");
  title.className = "item-name";
  title.textContent = row.nombre;
  item.append(title);

  const rawPrice = row.precio.replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".");
  const numericPrice = Number(rawPrice);
  if (Number.isFinite(numericPrice) && rawPrice !== "") {
    const price = document.createElement("p");
    price.className = "item-price";
    price.textContent = `$${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(numericPrice)}`;
    if (row.nota_precio && row.nota_precio.toLocaleLowerCase("es-AR") !== "adicional") {
      const note = document.createElement("span");
      note.className = "price-note";
      note.textContent = row.nota_precio;
      price.append(note);
    }
    item.append(price);
  }

  if (row.descripcion) {
    const description = document.createElement("p");
    description.className = "item-description";
    description.textContent = row.descripcion;
    item.append(description);
  }

  const labels = row.etiquetas.split(";").map((label) => label.trim().toLocaleLowerCase("es-AR")).filter(Boolean);
  if (isMarked(row.mas_pedido) || isAdditional || labels.length) {
    const details = document.createElement("div");
    details.className = "item-details";
    if (isMarked(row.mas_pedido)) {
      const badge = document.createElement("span");
      badge.className = "popular-badge";
      badge.textContent = "Más pedido";
      details.append(badge);
    }
    if (isAdditional) {
      const badge = document.createElement("span");
      badge.className = "additional-badge";
      badge.textContent = "Adicional";
      details.append(badge);
    }
    labels.forEach((label) => {
      const tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = LABELS[label] || label;
      details.append(tag);
    });
    item.append(details);
  }
  return item;
}

function collectGroups(rows) {
  const groups = new Map();
  rows.forEach((row) => {
    if (!groups.has(row.grupo)) groups.set(row.grupo, new Map());
    const categories = groups.get(row.grupo);
    if (!categories.has(row.categoria)) categories.set(row.categoria, []);
    categories.get(row.categoria).push(row);
  });
  return groups;
}

function renderNavigation(groups) {
  groupNav.replaceChildren();
  categoryNav.replaceChildren();

  const visibleGroupNames = GROUP_ORDER.filter((group) => groups.has(group));
  visibleGroupNames.forEach((group) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = group;
    button.dataset.group = group;
    button.setAttribute("aria-current", String(group === currentGroup));
    button.addEventListener("click", () => {
      setActiveGroup(group);
      document.getElementById(`group-${safeId(group)}`)?.scrollIntoView({ behavior: "smooth" });
    });
    groupNav.append(button);
  });

  const categories = groups.get(currentGroup);
  if (!categories) return;
  categories.forEach((_, category) => {
    const link = document.createElement("a");
    link.href = `#category-${safeId(currentGroup)}-${safeId(category)}`;
    link.textContent = category;
    link.addEventListener("click", () => setActiveCategory(link.href));
    categoryNav.append(link);
  });
}

function setActiveCategory(href) {
  categoryNav.querySelectorAll("a").forEach((link) => {
    if (link.href === href) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}

function setActiveGroup(group) {
  if (currentGroup === group && groupNav.childElementCount) return;
  currentGroup = group;
  groupNav.querySelectorAll("button").forEach((button) => {
    button.setAttribute("aria-current", String(button.dataset.group === currentGroup));
  });
  renderNavigation(collectGroups(getVisibleRows()));
}

function updateActiveSection() {
  const groups = [...menuContent.querySelectorAll(".menu-group")];
  if (!groups.length) return;
  const navBottom = document.querySelector(".navigation-shell").getBoundingClientRect().bottom;
  const activationLine = navBottom + 60;
  let activeGroupSection = groups[0];
  groups.forEach((section) => {
    if (section.querySelector(".group-title").getBoundingClientRect().top <= activationLine) {
      activeGroupSection = section;
    }
  });
  const group = activeGroupSection.querySelector(".group-title").textContent;
  if (group && group !== currentGroup) setActiveGroup(group);
  const categories = [...activeGroupSection.querySelectorAll(".menu-category")];
  let activeCategory = categories[0];
  categories.forEach((category) => {
    if (category.getBoundingClientRect().top <= navBottom + 75) activeCategory = category;
  });
  if (!activeCategory) return;
  const activeLink = [...categoryNav.querySelectorAll("a")]
    .find((anchor) => anchor.hash === `#${activeCategory.id}`);
  if (activeLink) setActiveCategory(activeLink.href);
}

function scheduleActiveSectionUpdate() {
  if (scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    updateActiveSection();
    scrollFrame = 0;
  });
}

function renderMenu() {
  const rows = getVisibleRows();
  const groups = collectGroups(rows);
  menuContent.replaceChildren();
  emptyState.hidden = rows.length > 0;
  renderNavigation(groups);

  const groupNames = [...groups.keys()].sort((left, right) => {
    const leftIndex = GROUP_ORDER.indexOf(left);
    const rightIndex = GROUP_ORDER.indexOf(right);
    return (leftIndex < 0 ? Number.MAX_SAFE_INTEGER : leftIndex)
      - (rightIndex < 0 ? Number.MAX_SAFE_INTEGER : rightIndex);
  });

  groupNames.forEach((groupName) => {
    const groupSection = document.createElement("section");
    groupSection.className = "menu-group";
    groupSection.id = `group-${safeId(groupName)}`;
    const heading = document.createElement("h2");
    heading.className = "group-title";
    heading.textContent = groupName;
    groupSection.append(heading);

    const categories = groups.get(groupName);
    categories.forEach((categoryRows, categoryName) => {
      const section = document.createElement("section");
      section.className = "menu-category";
      section.id = `category-${safeId(groupName)}-${safeId(categoryName)}`;
      section.dataset.group = groupName;
      const categoryHeading = document.createElement("h3");
      categoryHeading.className = "section-ribbon";
      categoryHeading.textContent = categoryName;
      if (normalizeText(categoryName) !== normalizeText(groupName)) {
        section.append(categoryHeading);
      }

      let activeSubcategory = null;
      sortRows(categoryRows).forEach((row) => {
        if (!row.nombre.trim()) {
          if (row.descripcion.trim()) section.append(createNotice(row.descripcion));
          return;
        }
        const subcategory = row.subcategoria.trim();
        const nameStartsWithSubcategory = subcategory
          && normalizeText(row.nombre).startsWith(normalizeText(subcategory));
        if (subcategory && subcategory !== activeSubcategory && !nameStartsWithSubcategory) {
          const subheading = document.createElement("h4");
          subheading.className = "subsection-title";
          subheading.textContent = subcategory;
          section.append(subheading);
          activeSubcategory = subcategory;
        }
        section.append(createProduct(row));
      });
      groupSection.append(section);
    });
    menuContent.append(groupSection);
  });

  if (rows.length) {
    const firstGroup = groupNames[0];
    if (!groupNames.includes(currentGroup)) currentGroup = firstGroup;
    renderNavigation(groups);
    updateActiveSection();
  }
}

function connectContactLinks() {
  const locations = {
    oeste: { address: "Diag. Cervantes 357, Río Cuarto, Córdoba" },
    mugnaini: { address: "Bv. Mugnaini 751, Río Cuarto, Córdoba" }
  };
  document.querySelectorAll("[data-action]").forEach((link) => {
    const location = link.dataset.location;
    if (link.dataset.action === "whatsapp") {
      link.href = `https://wa.me/${WHATSAPP_NUMBERS[location]}`;
    } else if (link.dataset.action === "call") {
      link.href = `tel:${PHONE_NUMBERS[location]}`;
    } else if (link.dataset.action === "maps") {
      const query = new URLSearchParams({ api: "1", query: locations[location].address });
      link.href = `https://www.google.com/maps/search/?${query.toString()}`;
    }
  });
}

function connectKeyboardNavigation() {
  groupNav.addEventListener("keydown", (event) => {
    const buttons = [...groupNav.querySelectorAll("button")];
    const activeIndex = buttons.indexOf(document.activeElement);
    let nextIndex = activeIndex;
    if (event.key === "ArrowRight") nextIndex = (activeIndex + 1) % buttons.length;
    else if (event.key === "ArrowLeft") nextIndex = (activeIndex - 1 + buttons.length) % buttons.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = buttons.length - 1;
    else return;
    event.preventDefault();
    buttons[nextIndex]?.focus();
    buttons[nextIndex]?.click();
  });
}

async function loadMenu() {
  if (SHEET_CSV_URL.trim()) {
    try {
      const response = await fetch(SHEET_CSV_URL, { cache: "no-store" });
      if (!response.ok) throw new Error(`Google Sheets respondió ${response.status}.`);
      menuRows = parseCSV(await response.text());
      statusMessage.textContent = "Carta actualizada desde Google Sheets.";
    } catch (error) {
      console.warn("No se pudo cargar la carta remota; se usará la copia local.", error);
      try {
        const response = await fetch("data/menu.csv");
        if (!response.ok) throw new Error(`El respaldo local respondió ${response.status}.`);
        menuRows = parseCSV(await response.text());
        statusMessage.textContent = "No se pudo actualizar la carta; mostramos la copia local.";
      } catch (backupError) {
        statusMessage.textContent = "No se pudo cargar la carta. Revisá la conexión o el archivo CSV.";
        console.error("Falló la carga de la carta remota y del respaldo local.", backupError);
        return;
      }
    }
  } else {
    try {
      const response = await fetch("data/menu.csv");
      if (!response.ok) throw new Error(`El respaldo local respondió ${response.status}.`);
      menuRows = parseCSV(await response.text());
      statusMessage.textContent = "Mostrando la carta local.";
    } catch (error) {
      statusMessage.textContent = "No se pudo cargar la carta. Revisá la conexión o el archivo CSV.";
      console.error("Falló la carga de la carta local.", error);
      return;
    }
  }
  renderMenu();
}

searchInput.addEventListener("input", () => {
  currentQuery = searchInput.value;
  clearSearchButton.hidden = !currentQuery;
  renderMenu();
});
clearSearchButton.addEventListener("click", () => {
  searchInput.value = "";
  currentQuery = "";
  clearSearchButton.hidden = true;
  searchInput.focus();
  renderMenu();
});

connectContactLinks();
connectKeyboardNavigation();
window.addEventListener("scroll", scheduleActiveSectionUpdate, { passive: true });
loadMenu();
