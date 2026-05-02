const authPanel = document.querySelector("[data-auth-panel]");
const authForm = document.querySelector("[data-auth-form]");
const adminApp = document.querySelector("[data-admin-app]");
const userEmail = document.querySelector("[data-user-email]");
const signOutButton = document.querySelector("[data-sign-out]");
const itemForm = document.querySelector("[data-item-form]");
const existingItemSelect = document.querySelector("[data-existing-item]");
const libraryList = document.querySelector("[data-library-list]");
const statusLine = document.querySelector("[data-status]");

const sessionStorageKey = "maaadnomad-admin-session";
const supabaseConfig = window.MAAADNOMAD_SUPABASE_CONFIG ?? {};
const supabaseUrl = (supabaseConfig.url ?? "")
  .replace(/\/rest\/v1\/?$/, "")
  .replace(/\/$/, "");
const supabaseKey = supabaseConfig.anonKey ?? "";
const hasSupabaseConfig =
  /^https:\/\/.+\.supabase\.co$/.test(supabaseUrl) &&
  Boolean(supabaseKey) &&
  !supabaseKey.includes("YOUR_SUPABASE");

let portfolioItems = [];
let mediaRows = [];

function setStatus(message, isError = false) {
  statusLine.textContent = message;
  statusLine.style.color = isError ? "#b00020" : "";
}

function getStoredSession() {
  const rawSession = window.localStorage.getItem(sessionStorageKey);

  if (!rawSession) {
    return null;
  }

  try {
    const session = JSON.parse(rawSession);
    if (session.expiresAt && session.expiresAt < Date.now()) {
      window.localStorage.removeItem(sessionStorageKey);
      return null;
    }
    return session;
  } catch {
    window.localStorage.removeItem(sessionStorageKey);
    return null;
  }
}

function setStoredSession(session) {
  window.localStorage.setItem(sessionStorageKey, JSON.stringify(session));
}

function clearStoredSession() {
  window.localStorage.removeItem(sessionStorageKey);
}

function getAccessToken() {
  return getStoredSession()?.accessToken ?? "";
}

async function readResponse(response) {
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const message =
      data?.msg ||
      data?.message ||
      data?.error_description ||
      data?.error ||
      `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return data;
}

function dbHeaders({ token, prefer } = {}) {
  const headers = {
    apikey: supabaseKey,
    "Content-Type": "application/json",
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (prefer) {
    headers.Prefer = prefer;
  }

  return headers;
}

async function dbRequest(path, options = {}) {
  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    ...options,
    headers: {
      ...dbHeaders({ token: getAccessToken(), prefer: options.prefer }),
      ...(options.headers ?? {}),
    },
  });

  return readResponse(response);
}

function safeFileName(fileName) {
  const safeName = fileName
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");

  return safeName || "media";
}

function getMediaType(file) {
  return file.type.startsWith("video/") ? "video" : "image";
}

function publicUrlForPath(path) {
  return `${supabaseUrl}/storage/v1/object/public/portfolio-media/${path}`;
}

async function uploadFile(file, item) {
  const safeItemFolder = safeFileName(item.label).replace(/\./g, "-");
  const path = `${item.kind}/${safeItemFolder}/${Date.now()}-${safeFileName(file.name)}`;

  const response = await fetch(
    `${supabaseUrl}/storage/v1/object/portfolio-media/${path}`,
    {
      method: "POST",
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${getAccessToken()}`,
        "Content-Type": file.type || "application/octet-stream",
        "x-upsert": "false",
      },
      body: file,
    }
  );

  await readResponse(response);

  return {
    path,
    url: publicUrlForPath(path),
  };
}

async function loadAdminData() {
  portfolioItems =
    (await dbRequest(
      "portfolio_items?select=id,label,kind,title,is_active,sort_order&order=sort_order.asc"
    )) ?? [];

  const itemIds = portfolioItems.map((item) => item.id);
  if (!itemIds.length) {
    mediaRows = [];
    renderAdminData();
    return;
  }

  mediaRows =
    (await dbRequest(
      `portfolio_item_media?select=id,item_id,media_type,url,poster_url,storage_path,poster_storage_path,alt_text,sort_order&item_id=in.(${itemIds.join(
        ","
      )})&order=sort_order.asc`
    )) ?? [];

  renderAdminData();
}

function renderAdminData() {
  existingItemSelect.innerHTML = '<option value="">New item</option>';

  portfolioItems.forEach((item) => {
    const option = document.createElement("option");
    option.value = item.id;
    option.textContent = `${item.label} / ${item.kind}`;
    existingItemSelect.append(option);
  });

  libraryList.replaceChildren();

  portfolioItems.forEach((item) => {
    const itemMedia = mediaRows.filter((media) => media.item_id === item.id);
    const article = document.createElement("article");
    article.className = "library-item";

    const summary = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = item.label;
    const meta = document.createElement("p");
    meta.className = "library-meta";
    meta.textContent = `${item.kind} / order ${item.sort_order} / ${
      item.is_active ? "visible" : "hidden"
    } / ${itemMedia.length} media`;
    summary.append(title, meta);

    const mediaList = document.createElement("div");
    mediaList.className = "media-list";
    itemMedia.forEach((media) => {
      const row = document.createElement("div");
      row.className = "media-row";

      const link = document.createElement("a");
      link.href = media.url;
      link.target = "_blank";
      link.rel = "noreferrer";
      link.textContent = `${media.media_type} ${media.sort_order}`;

      const removeButton = document.createElement("button");
      removeButton.type = "button";
      removeButton.textContent = "Delete";
      removeButton.addEventListener("click", () => deleteMedia(media));

      row.append(link, removeButton);
      mediaList.append(row);
    });

    article.append(summary, mediaList);
    libraryList.append(article);
  });
}

function populateItemForm(itemId) {
  const item = portfolioItems.find((portfolioItem) => portfolioItem.id === itemId);
  const elements = itemForm.elements;

  if (!item) {
    elements.label.value = "";
    elements.kind.value = "designs";
    elements.title.value = "";
    elements.sortOrder.value = String(portfolioItems.length + 1);
    elements.isActive.checked = true;
    return;
  }

  elements.label.value = item.label;
  elements.kind.value = item.kind;
  elements.title.value = item.title;
  elements.sortOrder.value = String(item.sort_order);
  elements.isActive.checked = item.is_active;
}

function getNextMediaOrder(itemId) {
  const existingOrders = mediaRows
    .filter((media) => media.item_id === itemId)
    .map((media) => media.sort_order);
  return existingOrders.length ? Math.max(...existingOrders) + 1 : 1;
}

async function saveItem(event) {
  event.preventDefault();

  if (!hasSupabaseConfig) {
    setStatus("Connect Supabase in supabase-config.js before using admin.", true);
    return;
  }

  const submitButton = itemForm.querySelector('button[type="submit"]');
  const formData = new FormData(itemForm);
  const mediaFiles = itemForm.elements.mediaFiles.files;
  const posterFile = itemForm.elements.posterFile.files[0];
  const label = String(formData.get("label")).trim().toUpperCase();
  const kind = formData.get("kind");

  if (!label) {
    setStatus("Add an item label first.", true);
    return;
  }

  submitButton.disabled = true;
  setStatus("Saving item...");

  try {
    const savedItems = await dbRequest("portfolio_items?on_conflict=label", {
      method: "POST",
      prefer: "resolution=merge-duplicates,return=representation",
      body: JSON.stringify([
        {
          label,
          kind,
          title: String(formData.get("title")).trim() || label,
          sort_order: Number(formData.get("sortOrder")) || 0,
          is_active: Boolean(formData.get("isActive")),
        },
      ]),
    });
    const savedItem = savedItems[0];

    let posterUpload = null;
    if (posterFile) {
      posterUpload = await uploadFile(posterFile, savedItem);
    }

    let nextOrder = getNextMediaOrder(savedItem.id);
    const mediaInserts = [];

    for (const file of mediaFiles) {
      const upload = await uploadFile(file, savedItem);
      const mediaType = getMediaType(file);

      mediaInserts.push({
        item_id: savedItem.id,
        media_type: mediaType,
        url: upload.url,
        poster_url: mediaType === "video" ? posterUpload?.url ?? null : null,
        storage_path: upload.path,
        poster_storage_path: mediaType === "video" ? posterUpload?.path ?? null : null,
        alt_text: String(formData.get("altText")).trim() || `${label} ${nextOrder}`,
        sort_order: nextOrder,
      });

      nextOrder += 1;
    }

    if (mediaInserts.length) {
      await dbRequest("portfolio_item_media", {
        method: "POST",
        prefer: "return=minimal",
        body: JSON.stringify(mediaInserts),
      });
    }

    if (posterUpload && !mediaInserts.some((media) => media.media_type === "video")) {
      const existingVideo = mediaRows.find(
        (media) => media.item_id === savedItem.id && media.media_type === "video"
      );

      if (existingVideo) {
        await dbRequest(`portfolio_item_media?id=eq.${existingVideo.id}`, {
          method: "PATCH",
          prefer: "return=minimal",
          body: JSON.stringify({
            poster_url: posterUpload.url,
            poster_storage_path: posterUpload.path,
          }),
        });
      } else if (kind === "videos") {
        await dbRequest("portfolio_item_media", {
          method: "POST",
          prefer: "return=minimal",
          body: JSON.stringify([
            {
              item_id: savedItem.id,
              media_type: "image",
              url: posterUpload.url,
              storage_path: posterUpload.path,
              alt_text: `${label} video poster`,
              sort_order: nextOrder,
            },
          ]),
        });
      }
    }

    itemForm.reset();
    itemForm.elements.kind.value = kind;
    itemForm.elements.isActive.checked = true;
    await loadAdminData();
    setStatus(`${label} saved.`);
  } catch (error) {
    setStatus(error.message || "Save failed.", true);
  } finally {
    submitButton.disabled = false;
  }
}

async function deleteMedia(media) {
  const confirmed = window.confirm("Delete this media row?");
  if (!confirmed) {
    return;
  }

  setStatus("Deleting media...");

  try {
    await dbRequest(`portfolio_item_media?id=eq.${media.id}`, {
      method: "DELETE",
      prefer: "return=minimal",
    });

    await loadAdminData();
    setStatus("Media deleted.");
  } catch (error) {
    setStatus(error.message || "Delete failed.", true);
  }
}

async function signIn(event) {
  event.preventDefault();

  if (!hasSupabaseConfig) {
    setStatus("Connect Supabase in supabase-config.js before signing in.", true);
    return;
  }

  const formData = new FormData(authForm);
  setStatus("Signing in...");

  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: dbHeaders(),
      body: JSON.stringify({
        email: String(formData.get("email")).trim(),
        password: String(formData.get("password")),
      }),
    });
    const data = await readResponse(response);

    setStoredSession({
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: Date.now() + data.expires_in * 1000,
      user: data.user,
    });

    await syncSession();
  } catch (error) {
    setStatus(error.message, true);
  }
}

async function signOut() {
  clearStoredSession();
  await syncSession();
}

async function syncSession() {
  if (!hasSupabaseConfig) {
    authPanel.hidden = false;
    adminApp.hidden = true;
    setStatus("Connect Supabase in supabase-config.js before using admin.", true);
    return;
  }

  const session = getStoredSession();

  authPanel.hidden = Boolean(session);
  adminApp.hidden = !session;

  if (!session) {
    userEmail.textContent = "";
    setStatus("");
    return;
  }

  userEmail.textContent = session.user?.email ?? "";
  setStatus("Loading admin data...");

  try {
    await loadAdminData();
    setStatus("Ready.");
  } catch (error) {
    setStatus(error.message || "Could not load admin data.", true);
  }
}

authForm.addEventListener("submit", signIn);
signOutButton.addEventListener("click", signOut);
itemForm.addEventListener("submit", saveItem);
existingItemSelect.addEventListener("change", () => {
  populateItemForm(existingItemSelect.value);
});

syncSession();
